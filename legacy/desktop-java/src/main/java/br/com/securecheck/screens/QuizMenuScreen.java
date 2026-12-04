package br.com.securecheck.screens;

import br.com.securecheck.ai.AiService;
import br.com.securecheck.app.App;
import br.com.securecheck.ui.Assets;
import br.com.securecheck.ui.Fx;
import br.com.securecheck.ui.Modal;
import br.com.securecheck.ui.Node;
import br.com.securecheck.ui.Nodes;
import br.com.securecheck.ui.RichText;
import br.com.securecheck.ui.Screen;
import br.com.securecheck.ui.Theme;

import java.awt.Color;
import java.awt.Graphics2D;

/** Estudos > Quiz: "Gerar novo quiz" com Tema e Número de questões. */
public class QuizMenuScreen extends Screen {

    private final App app;
    static String theme = "Geral";
    static int count = 5;

    public QuizMenuScreen(App app) {
        this.app = app;
        this.title = "Estudos";
        this.tab = 1;
        this.headerTop = 109;
        this.headerGap = 31;
        this.bg = Assets.Bg.PINK;
    }

    @Override
    protected void buildHeader(Nodes.Column h) {
        h.add(LessonsScreen.tabs(app, true));
    }

    @Override
    protected void build(Nodes.Column c) {
        c.add(UI.glassText(UI.center("Gerar novo quiz", Theme.accentText(), 700, 24), 51, 12, 8));
        c.add(UI.gap(19));
        PillRow t = new PillRow("Tema:", AiService.themeShort(theme), this::chooseTheme);
        c.add(t);
        c.add(UI.gap(19));
        PillRow n = new PillRow("Número de questões:", Integer.toString(count), () -> {
            count = count == 5 ? 10 : count == 10 ? 15 : 5;
            rebuild();
        });
        c.add(n);
        c.add(UI.gap(31));
        c.add(UI.primary("Iniciar quiz", () -> app.go(new QuizLoadingScreen(app, theme, count), 1)));
        c.add(UI.gap(11));
        c.add(UI.secondary("Últimos quizzes", () -> app.go(new QuizHistoryScreen(app), 1)));
        c.add(UI.gap(18));
        String info = app.ai.configured()
                ? (Theme.easy ? "A IA cria perguntas novas toda vez, em linguagem bem simples." : "A IA cria perguntas novas e diferentes toda vez que você inicia um quiz.")
                : "A IA não está configurada: o quiz usa o banco de perguntas do app. Ative a IA em Ajustes para perguntas sempre novas.";
        c.add(UI.text(info, Theme.alpha(Theme.text(), 0.85), 600, 14, RichText.Align.CENTER));
    }

    private void chooseTheme() {
        Modal m = new Modal(340);
        m.box.add(UI.text("Escolha o tema", Theme.accentText(), 800, 24, RichText.Align.CENTER));
        String[] desc = {"Um pouco de tudo sobre segurança digital",
                "Golpe do falso parente, clonagem, Pix falso",
                "Senhas fortes, verificação em duas etapas",
                "Lojas falsas, cadeado, boletos e entregas",
                "Privacidade, perfis falsos, fake news"};
        for (int i = 0; i < AiService.THEMES.length; i++) {
            String th = AiService.THEMES[i];
            RichText rt = new RichText(th + "\n", Color.WHITE, 800, 18).align(RichText.Align.CENTER).shadow(false);
            rt.add(desc[i], Theme.alpha(Color.WHITE, 0.85), 600, 13);
            Nodes.Box b = new Nodes.Box(th.equals(theme) ? Nodes.Style.PRIMARY : Nodes.Style.SECONDARY, new Nodes.Text(rt));
            b.minH = 58;
            b.padY = 8;
            b.onClick = () -> {
                theme = th;
                closeModal();
                rebuild();
            };
            m.box.add(b);
        }
        openModal(m);
    }

    /** Linha de vidro com o rótulo à esquerda e a "pílula" rosa à direita (Tema / Número de questões). */
    static class PillRow extends Node {
        final RichText label, value;

        PillRow(String label, String value, Runnable click) {
            this.label = new RichText(label, Theme.text(), 700, 24);
            this.value = new RichText(value, Color.WHITE, 700, 24).align(RichText.Align.CENTER).shadow(false);
            this.onClick = click;
        }

        float pillW() {
            value.layout(1000);
            return Math.max(109, value.maxLineWidth() + 34);
        }

        @Override
        public float measure(float width) {
            return Math.max(51, label.layout(width - pillW() - 12) + 20);
        }

        @Override
        public void paint(Graphics2D g) {
            Fx.glass(g, x, y, w, h);
            float pw = pillW();
            float lh = label.layout(w - pw - 12);
            label.paint(g, x + 14, y + (h - lh) / 2, w - pw - 12);
            Color pc = Theme.primary();
            if (hoverT > 0.01f) pc = Theme.mix(pc, Color.WHITE, 0.12 * hoverT);
            Fx.box(g, x + w - pw, y, pw, h, 20, pc, true, false, Theme.buttonBorder());
            float vh = value.layout(pw - 10);
            value.paint(g, x + w - pw + 5, y + (h - vh) / 2, pw - 10);
        }
    }

    @Override
    public void onBack() {
        app.home();
    }
}
