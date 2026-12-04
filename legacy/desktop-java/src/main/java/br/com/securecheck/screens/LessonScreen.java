package br.com.securecheck.screens;

import br.com.securecheck.app.App;
import br.com.securecheck.data.Material;
import br.com.securecheck.ui.Assets;
import br.com.securecheck.ui.Fx;
import br.com.securecheck.ui.Nodes;
import br.com.securecheck.ui.RichText;
import br.com.securecheck.ui.Screen;
import br.com.securecheck.ui.Theme;

import javax.swing.JTextField;
import java.awt.BasicStroke;
import java.awt.Color;
import java.awt.Graphics2D;
import java.awt.geom.Ellipse2D;
import java.awt.geom.Path2D;
import java.util.ArrayList;
import java.util.List;

/**
 * Leitor de uma lição (protótipo "AAAA"): título num cartão, o texto num
 * cartão grande com rolagem (e a barrinha rosa) e o botão Voltar.
 *
 * Além de texto e imagens, as lições têm blocos interativos:
 * "É golpe ou não?" com mensagens e sites simulados, "Mito ou verdade",
 * perguntinhas rápidas, listas para marcar e um testador de senhas.
 */
public class LessonScreen extends Screen {

    private final App app;
    private final Material m;
    private Nodes.Scroll reader;
    private static final float CARD_H = 472;

    public LessonScreen(App app, Material m) {
        this.app = app;
        this.m = m;
        this.title = "Estudos";
        this.tab = 1;
        this.headerTop = 109;
        this.headerGap = 11;
        this.bg = Assets.Bg.PINK;
    }

    @Override
    protected void buildHeader(Nodes.Column h) {
        Nodes.Box t = UI.glassText(UI.center(m.title, Theme.lessonText(), 700, 24), 71, 14, 10);
        h.padX = 15;
        h.padTop = 0;
        t.fixedW = 364;
        t.alignX = 0;
        h.add(t);
    }

    @Override
    protected void build(Nodes.Column c) {
        Nodes.Column col = new Nodes.Column(14);
        if (Theme.easy) {
            Nodes.Box tag = new Nodes.Box(Nodes.Style.PRIMARY, new Nodes.Text(UI.center("Modo Fácil ligado", Color.WHITE, 700, 14).shadow(false)));
            tag.minH = 28;
            tag.padY = 4;
            tag.fixedW = 170;
            col.add(tag);
        }
        for (Material.Block b : m.blocks(Theme.easy)) addBlock(col, b);
        col.add(UI.gap(4));
        col.add(UI.text(Theme.easy ? "Muito bem! Você chegou ao fim desta lição." : "Fim da lição. Que tal testar o que aprendeu na aba Quiz?",
                Theme.accentText(), 800, 16, RichText.Align.CENTER));

        float viewH = CARD_H - 28;
        reader = new Nodes.Scroll(col, viewH);
        reader.barX = 354;
        reader.onReachEnd = () -> {
            if (app.store.readLessons.add(m.id)) app.store.saveSettings();
        };
        Nodes.Box card = new Nodes.Box(Nodes.Style.GLASS, reader);
        card.padX = 17;
        card.padY = 14;
        card.minH = CARD_H;
        card.centerV = false;
        c.add(card);
        c.add(UI.gap(14));
        c.add(UI.secondary("Voltar", this::back));
    }

    // ===================================================================== blocos

    private void addBlock(Nodes.Column col, Material.Block b) {
        switch (b.type) {
            case "p":
                col.add(new Nodes.Text(new RichText(b.get(0), Theme.lessonText(), 700, 16).align(RichText.Align.JUSTIFY)));
                break;
            case "h":
                col.add(new Nodes.Text(new RichText(b.get(0), Theme.accentText(), 800, 21)));
                break;
            case "img": {
                Nodes.Img img = new Nodes.Img(Assets.img(b.get(0)), 20);
                col.add(img);
                if (!b.get(1).isEmpty()) col.add(UI.text(b.get(1), Theme.alpha(Theme.lessonText(), 0.8), 600, 13, RichText.Align.CENTER));
                break;
            }
            case "imgs": {
                // duas imagens lado a lado, com a mesma altura (como no protótipo)
                java.awt.image.BufferedImage i1 = Assets.img(b.get(0)), i2 = Assets.img(b.get(1));
                col.add(new Nodes.Custom(w -> 128f * w / 341f, null) {
                    {
                        painter = g -> {
                            float w1 = (w - 7) * 151f / 334f;
                            Fx.roundedImage(g, i1, x, y, w1, h, 20);
                            Fx.roundedImage(g, i2, x + w1 + 7, y, w - w1 - 7, h, 20);
                        };
                    }
                });
                break;
            }
            case "dica":
                col.add(callout("DICA", b.get(0), Theme.primary()));
                break;
            case "alerta":
                col.add(callout("ATENÇÃO", b.get(0), Theme.danger()));
                break;
            case "lista":
                for (String it : b.items(0)) col.add(bullet("•", it));
                break;
            case "passos": {
                int n = 1;
                for (String it : b.items(0)) col.add(bullet((n++) + ".", it));
                break;
            }
            case "check":
                col.add(new Checklist(b.items(0)));
                break;
            case "sms":
                col.add(new Choice(new MessageMock(b.get(0), b.get(1)), "É golpe ou não?", List.of("É golpe", "Parece seguro"),
                        b.get(2).toLowerCase().startsWith("golpe") ? 0 : 1, b.get(3)));
                break;
            case "site":
                col.add(new Choice(new SiteMock(b.get(0)), "Você entraria neste site?", List.of("É golpe", "Parece seguro"),
                        b.get(1).toLowerCase().startsWith("golpe") ? 0 : 1, b.get(2)));
                break;
            case "mito": {
                RichText st = UI.center("\"" + b.get(0) + "\"", Color.WHITE, 700, 17).shadow(false);
                Nodes.Box stBox = new Nodes.Box(Nodes.Style.DEEP, new Nodes.Text(st));
                stBox.padX = 14;
                stBox.padY = 14;
                col.add(new Choice(stBox, "Mito ou verdade?", List.of("Mito", "Verdade"),
                        b.get(1).toLowerCase().startsWith("mito") ? 0 : 1, b.get(2)));
                break;
            }
            case "quiz": {
                int correct = 0;
                try { correct = Integer.parseInt(b.get(2).trim()) - 1; } catch (Exception ignored) { }
                Nodes.Text q = new Nodes.Text(new RichText(b.get(0), Theme.lessonText(), 800, 17).align(RichText.Align.CENTER));
                col.add(new Choice(q, "Pergunta rápida", b.items(1), correct, b.get(3)));
                break;
            }
            case "senha":
                col.add(new PasswordTester());
                break;
            default:
                col.add(new Nodes.Text(new RichText(String.join(" ", b.f), Theme.lessonText(), 700, 16)));
        }
    }

    private Nodes.Box callout(String label, String text, Color c) {
        RichText rt = new RichText(label + "   ", Theme.highContrast ? Theme.text() : c, 800, 15);
        rt.add(text, Theme.lessonText(), 700, 15);
        Nodes.Box b = new Nodes.Box(Nodes.Style.CUSTOM, new Nodes.Text(rt));
        b.custom = Theme.alpha(c, Theme.dark ? 0.22 : 0.13);
        b.minH = 40;
        b.padX = 14;
        b.padY = 12;
        b.radius = 16;
        return b;
    }

    private Nodes.Text bullet(String mark, String text) {
        RichText rt = new RichText(mark + "  ", Theme.accentText(), 800, 16);
        rt.add(text, Theme.lessonText(), 700, 16);
        return new Nodes.Text(rt).pad(4, 0);
    }

    private void back() {
        app.go(new LessonsScreen(app), -1);
    }

    @Override
    public void onBack() {
        back();
    }

    // ===================================================================== interativos

    /**
     * Bloco de pergunta interativa: mostra algo (mensagem, site, frase...),
     * as opções como botões e, depois da resposta, a explicação colorida.
     */
    private class Choice extends Nodes.Column {
        private final List<Nodes.Button> buttons = new ArrayList<>();
        private final int correct;
        private int chosen = -1;
        private final Nodes.Box feedback;

        Choice(br.com.securecheck.ui.Node prompt, String label, List<String> opts, int correct, String explanation) {
            super(10);
            this.correct = correct;
            Nodes.Text lab = UI.text(label.toUpperCase(), Theme.accentText(), 800, 13, RichText.Align.CENTER);
            add(lab);
            add(prompt);
            Nodes.Column optCol = new Nodes.Column(8);
            Nodes.Row row = new Nodes.Row(8);
            boolean asRow = opts.size() == 2;
            for (int i = 0; i < opts.size(); i++) {
                final int idx = i;
                Nodes.Button bt = new Nodes.Button(opts.get(i), Nodes.Style.SECONDARY, 18, () -> answer(idx));
                bt.minH = 42;
                buttons.add(bt);
                if (asRow) row.add(bt);
                else optCol.add(bt);
            }
            add(asRow ? row : optCol);
            feedback = new Nodes.Box(Nodes.Style.CUSTOM, new Nodes.Text(new RichText("", Color.WHITE, 700, 15)));
            feedback.visible = false;
            feedback.padX = 14;
            feedback.padY = 12;
            feedback.radius = 16;
            feedback.minH = 40;
            this.explanation = explanation;
            add(feedback);
        }

        private final String explanation;

        void answer(int i) {
            if (chosen >= 0) return;
            chosen = i;
            boolean right = i == correct;
            for (int k = 0; k < buttons.size(); k++) {
                Nodes.Button bt = buttons.get(k);
                bt.onClick = null;
                bt.style = Nodes.Style.CUSTOM;
                if (k == correct) bt.custom = Theme.optionRight();
                else if (k == i) bt.custom = Theme.optionWrong();
                else bt.custom = Theme.alpha(Theme.secondary(), 0.45);
            }
            RichText rt = new RichText(right ? (Theme.easy ? "Acertou!  " : "Isso mesmo!  ") : "Não foi dessa vez.  ",
                    right ? Theme.safe() : Theme.danger(), 800, 15);
            rt.add(explanation, Theme.lessonText(), 700, 15);
            ((Nodes.Text) feedback.content).rt = rt;
            feedback.custom = Theme.alpha(right ? Theme.SAFE : Theme.DANGER, Theme.dark ? 0.25 : 0.16);
            feedback.visible = true;
            relayout();
        }
    }

    /** Mensagem de celular simulada (SMS/WhatsApp). */
    private static class MessageMock extends br.com.securecheck.ui.Node {
        final String sender;
        final RichText msg;

        MessageMock(String sender, String text) {
            this.sender = sender;
            this.msg = new RichText(text, Theme.dark ? Color.WHITE : Theme.hex("#2c051f"), 500, 15).shadow(false);
        }

        @Override
        public float measure(float width) {
            return 56 + msg.layout(width - 64) + 34;
        }

        @Override
        public void paint(Graphics2D g) {
            Color bg = Theme.dark ? Theme.hex("#1d0716") : Theme.hex("#fdf2f7");
            Fx.box(g, x, y, w, h, 18, bg, false, true, Theme.glassBorder());
            // cabeçalho com "foto" e nome
            g.setColor(Theme.alpha(Theme.primary(), 0.85));
            g.fill(new Ellipse2D.Float(x + 14, y + 12, 32, 32));
            RichText ini = UI.center(sender.isEmpty() ? "?" : sender.substring(0, 1).toUpperCase(), Color.WHITE, 800, 15).shadow(false);
            ini.paint(g, x + 14, y + 19, 32);
            new RichText(sender, Theme.accentText(), 800, 15).shadow(false).paint(g, x + 54, y + 19, w - 70);
            // balão
            float bh = msg.layout(w - 64) + 18;
            Color bubble = Theme.dark ? Theme.hex("#3a0d2d") : Color.WHITE;
            Fx.box(g, x + 14, y + 54, w - 40, bh, 14, bubble, false, false, null);
            msg.paint(g, x + 24, y + 63, w - 64);
            new RichText("agora", Theme.alpha(Theme.text(), 0.6), 500, 11).shadow(false).align(RichText.Align.RIGHT)
                    .paint(g, x + 14, y + 54 + bh + 4, w - 40);
        }
    }

    /** Barra de endereço de navegador simulada. */
    private static class SiteMock extends br.com.securecheck.ui.Node {
        final String url;

        SiteMock(String url) {
            this.url = url;
        }

        @Override
        public float measure(float width) {
            return 58 * Theme.scale();
        }

        @Override
        public void paint(Graphics2D g) {
            Color bg = Theme.dark ? Theme.hex("#1d0716") : Theme.hex("#fdf2f7");
            Fx.box(g, x, y, w, h, 16, bg, false, true, Theme.glassBorder());
            for (int i = 0; i < 3; i++) {
                g.setColor(i == 0 ? Theme.primary() : Theme.alpha(Theme.primary(), 0.4 - i * 0.1));
                g.fill(new Ellipse2D.Float(x + 12 + i * 12, y + h / 2 - 4, 8, 8));
            }
            float bx = x + 52, bw = w - 64;
            Fx.box(g, bx, y + 10, bw, h - 20, (h - 20) / 2, Theme.dark ? Theme.hex("#2c0b22") : Color.WHITE, true, false, null);
            boolean https = url.toLowerCase().startsWith("https");
            Color lock = https ? Theme.hex("#2f8f5b") : Theme.danger();
            float lx = bx + 12, ly = y + h / 2;
            g.setColor(lock);
            g.fill(Fx.rr(lx, ly - 2, 12, 9, 2));
            g.setStroke(new BasicStroke(2f));
            if (https) g.draw(new java.awt.geom.Arc2D.Float(lx + 2, ly - 9, 8, 12, 0, 180, java.awt.geom.Arc2D.OPEN));
            else g.draw(new java.awt.geom.Arc2D.Float(lx + 5, ly - 10, 8, 12, 0, 180, java.awt.geom.Arc2D.OPEN));
            RichText t = new RichText(UI.ellipsize(url, 34), Theme.dark ? Color.WHITE : Theme.DEEP, 600, 14).shadow(false);
            t.paint(g, lx + 20, ly - t.layout(bw - 40) / 2, bw - 40);
        }
    }

    /** Lista para marcar (ex.: "Já fiz isso"). */
    private class Checklist extends Nodes.Column {
        int done;
        final int total;
        final Nodes.Text bravo;

        Checklist(List<String> items) {
            super(8);
            total = items.size();
            add(UI.text(Theme.easy ? "MARQUE O QUE VOCÊ JÁ FAZ" : "CHECKLIST: MARQUE O QUE VOCÊ JÁ FAZ", Theme.accentText(), 800, 13, RichText.Align.CENTER));
            for (String it : items) add(new CheckRow(it, this));
            bravo = UI.text("Mandou bem! Você já faz tudo da lista.", Theme.safe(), 800, 15, RichText.Align.CENTER);
            bravo.visible = false;
            add(bravo);
        }

        void changed(boolean on) {
            done += on ? 1 : -1;
            boolean all = done == total;
            if (bravo.visible != all) {
                bravo.visible = all;
                relayout();
            }
        }
    }

    private static class CheckRow extends br.com.securecheck.ui.Node {
        final RichText rt;
        boolean on;
        float t;
        final Checklist parentList;

        CheckRow(String text, Checklist list) {
            this.rt = new RichText(text, Theme.lessonText(), 700, 15);
            this.parentList = list;
            this.onClick = () -> {
                on = !on;
                parentList.changed(on);
            };
        }

        @Override
        public float measure(float width) {
            return Math.max(44, rt.layout(width - 62) + 20);
        }

        @Override
        public boolean tick(float dt) {
            boolean a = super.tick(dt);
            float tg = on ? 1 : 0;
            if (Math.abs(t - tg) > 0.01f) {
                t += (tg - t) * Math.min(1, dt * 14);
                a = true;
            } else t = tg;
            return a;
        }

        @Override
        public void paint(Graphics2D g) {
            Color bg = Theme.mix(Theme.alpha(Theme.primary(), Theme.dark ? 0.12 : 0.08), Theme.alpha(Theme.SAFE, 0.25), t);
            Fx.box(g, x, y, w, h, 14, Theme.mix(bg, Theme.alpha(Color.WHITE, 0.3), hoverT * 0.3), false, false, Theme.glassBorder());
            float cx = x + 14, cy = y + h / 2 - 12;
            g.setColor(Theme.mix(Theme.alpha(Theme.secondary(), 0.35), Theme.optionRight(), t));
            g.fill(Fx.rr(cx, cy, 24, 24, 8));
            if (t > 0.05f) {
                g.setColor(Theme.alpha(Color.WHITE, t));
                g.setStroke(new BasicStroke(3f, BasicStroke.CAP_ROUND, BasicStroke.JOIN_ROUND));
                Path2D p = new Path2D.Float();
                p.moveTo(cx + 6, cy + 12);
                p.lineTo(cx + 10.5, cy + 16.5);
                p.lineTo(cx + 18, cy + 8);
                g.draw(p);
            }
            float th = rt.layout(w - 62);
            rt.paint(g, x + 50, y + (h - th) / 2, w - 62);
        }
    }

    /** Testador de senhas: a força aparece enquanto você digita (nada é salvo). */
    private class PasswordTester extends Nodes.Column {
        final JTextField field = new JTextField();

        PasswordTester() {
            super(10);
            add(UI.text(Theme.easy ? "TESTE UMA SENHA (NÃO USE A SUA DE VERDADE)" : "TESTADOR DE SENHAS (USE UMA SENHA DE EXEMPLO)", Theme.accentText(), 800, 13, RichText.Align.CENTER));
            Nodes.Input in = new Nodes.Input(field, "Digite uma senha para testar...", 52);
            add(in);
            Nodes.Custom meter = new Nodes.Custom(w -> 92f * Theme.scale(), null);
            meter.painter = g -> paintMeter(g, meter);
            add(meter);
        }

        void paintMeter(Graphics2D g, Nodes.Custom n) {
            String pw = field.getText();
            int score = PasswordMeter.score(pw);
            String[] names = {"Muito fraca", "Fraca", "Média", "Forte", "Muito forte"};
            Color[] cols = {Theme.hex("#d64545"), Theme.hex("#e07b39"), Theme.hex("#d9a13b"), Theme.hex("#5fae6e"), Theme.hex("#2f8f5b")};
            float seg = (n.w - 12) / 5f;
            for (int i = 0; i < 5; i++) {
                Color c = pw.isEmpty() || i > score ? Theme.alpha(Theme.secondary(), 0.2) : cols[score];
                g.setColor(c);
                g.fill(Fx.rr(n.x + i * (seg + 3), n.y, seg, 10, 5));
            }
            String line1 = pw.isEmpty() ? "Comece a digitar para ver a força." : names[score] + " — " + PasswordMeter.crackTime(pw);
            RichText rt = UI.center(line1, pw.isEmpty() ? Theme.lessonText() : cols[score], 800, 16);
            rt.add("\n" + PasswordMeter.tip(pw), Theme.lessonText(), 600, 14);
            rt.paint(g, n.x, n.y + 18, n.w);
        }
    }
}
