package br.com.securecheck.screens;

import br.com.securecheck.ai.AiService;
import br.com.securecheck.app.App;
import br.com.securecheck.data.Question;
import br.com.securecheck.data.QuizRecord;
import br.com.securecheck.ui.Assets;
import br.com.securecheck.ui.Fx;
import br.com.securecheck.ui.Modal;
import br.com.securecheck.ui.Node;
import br.com.securecheck.ui.Nodes;
import br.com.securecheck.ui.RichText;
import br.com.securecheck.ui.Screen;
import br.com.securecheck.ui.Theme;

import java.awt.Color;
import java.awt.Font;
import java.awt.Graphics2D;
import java.awt.font.FontRenderContext;
import java.awt.geom.AffineTransform;

/**
 * Tela da pergunta do quiz (frames 18 a 23 do protótipo):
 *  - fundo cinza enquanto responde, verde se acertou, vermelho se errou;
 *  - alternativas A-D em barras roxas (a escolhida fica rosa);
 *  - depois de confirmar, mostra a explicação da alternativa escolhida;
 *  - botões: Questão anterior | Selecionar alternativa / Próxima questão / Finalizar quiz | Abandonar quiz.
 *
 * Também funciona no modo "revisão" (depois que o quiz acabou).
 */
public class QuizScreen extends Screen {

    private final App app;
    private final QuizRecord rec;
    private int index;
    private int selected = -1;
    private final boolean review;

    public QuizScreen(App app, QuizRecord rec) {
        this(app, rec, 0, false);
    }

    public QuizScreen(App app, QuizRecord rec, int index, boolean review) {
        this.app = app;
        this.rec = rec;
        this.index = index;
        this.review = review;
        this.title = "Estudos";
        this.tab = 1;
        this.headerTop = 95;
        this.headerGap = 16;
        this.footerTop = 727;
        Question q = q();
        this.bg = !q.answered ? Assets.Bg.GRAY : q.isRight() ? Assets.Bg.GREEN : Assets.Bg.RED;
    }

    private Question q() {
        return rec.questions.get(index);
    }

    @Override
    protected void buildHeader(Nodes.Column h) {
        Nodes.Row r = new Nodes.Row(10);
        r.add(UI.glassText(UI.center(AiService.themeShort(rec.theme), Theme.accentText(), 700, 24), 51, 8, 8));
        r.add(UI.glassText(UI.center(String.format("Questão %02d", index + 1), Theme.accentText(), 700, 24), 51, 8, 8));
        h.add(r);
    }

    @Override
    protected void build(Nodes.Column c) {
        c.padX = 14;
        Question q = q();
        // enunciado: cartão de vidro 374x312 com rolagem se o texto for grande
        Nodes.Column stemCol = new Nodes.Column(0);
        stemCol.add(new Nodes.Text(new RichText(q.stem, Theme.lessonText(), 700, 16).align(RichText.Align.JUSTIFY)));
        Nodes.Scroll stemScroll = new Nodes.Scroll(stemCol, 312 - 24);
        stemScroll.centerWhenSmall = true;
        stemScroll.barX = 352;
        Nodes.Box stem = new Nodes.Box(Nodes.Style.GLASS, stemScroll);
        stem.padX = 13;
        stem.padY = 12;
        stem.minH = 312;
        stem.centerV = false;
        c.add(stem);
        c.add(UI.gap(16));

        Nodes.Column opts = new Nodes.Column(16);
        opts.padX = 5;
        for (int i = 0; i < q.options.size(); i++) {
            if (q.answered && i != q.chosen) continue; // depois de responder, fica só a escolhida
            opts.add(new OptionBar(i, q));
        }
        c.add(opts);
        if (q.answered) {
            c.add(UI.gap(16));
            Nodes.Box ex = UI.glassText(new RichText(q.explanationFor(q.chosen), Theme.lessonText(), 700, 16), 100, 12, 10);
            ((Nodes.Text) ex.content).rt.align(RichText.Align.LEFT);
            c.add(ex);
        }
    }

    @Override
    protected void buildFooter(Nodes.Column f) {
        f.padX = 12;
        Question q = q();
        Nodes.Row r = new Nodes.Row(7);
        Nodes.Button prev = small("Questão\nanterior", this::previous);
        prev.enabled = index > 0;
        Nodes.Button mid;
        if (!q.answered) {
            mid = small("Selecionar\nalternativa", this::confirm);
            mid.enabled = selected >= 0;
        } else if (index < rec.questions.size() - 1) {
            mid = small("Próxima\nquestão", this::next);
        } else {
            mid = small(review ? "Ver\nresultado" : "Finalizar\nquiz", this::finish);
        }
        Nodes.Button quit = small(review ? "Sair da\nrevisão" : "Abandonar\nquiz", this::quit);
        r.add(prev);
        r.add(mid);
        r.add(quit);
        f.add(r);
    }

    private Nodes.Button small(String label, Runnable r) {
        Nodes.Button b = new Nodes.Button(label, Nodes.Style.PRIMARY, 18, r);
        b.minH = 51;
        b.padX = 4;
        b.padY = 3;
        ((Nodes.Text) b.content).rt.lineHeight = 1.05f;
        return b;
    }

    private void select(int i) {
        if (q().answered) return;
        selected = i;
        rebuild();
    }

    private void confirm() {
        Question q = q();
        if (selected < 0 || q.answered) return;
        q.chosen = selected;
        q.answered = true;
        setBg(q.isRight() ? Assets.Bg.GREEN : Assets.Bg.RED);
        rebuild();
    }

    private void previous() {
        if (index > 0) app.go(new QuizScreen(app, rec, index - 1, review), -1);
    }

    private void next() {
        app.go(new QuizScreen(app, rec, index + 1, review), 1);
    }

    private void finish() {
        if (!review) {
            rec.date = System.currentTimeMillis();
            app.store.addQuiz(rec);
        }
        app.go(new QuizResultScreen(app, rec, !review && rec.feedback.isEmpty()), 1);
    }

    private void quit() {
        if (review) {
            app.go(new QuizResultScreen(app, rec, false), -1);
            return;
        }
        Modal m = new Modal(330);
        m.box.add(UI.text("Abandonar o quiz?", Theme.accentText(), 800, 24, RichText.Align.CENTER));
        m.box.add(UI.text("Seu progresso neste quiz vai ser perdido.", Theme.text(), 600, 16, RichText.Align.CENTER));
        m.box.add(UI.gap(4));
        m.box.add(UI.primary("Sim, abandonar", () -> {
            closeModal();
            app.go(new QuizMenuScreen(app), -1);
        }));
        m.box.add(UI.secondary("Continuar", this::closeModal));
        openModal(m);
    }

    @Override
    public void onBack() {
        quit();
    }

    // ============================================================ alternativa

    /** Barra de alternativa: pílula branca com a letra + texto branco na barra colorida. */
    private class OptionBar extends Node {
        final int i;
        final Question q;
        final String text;

        OptionBar(int i, Question q) {
            this.i = i;
            this.q = q;
            this.text = q.options.get(i);
            if (!q.answered && !review) onClick = () -> select(i);
        }

        Color color() {
            if (q.answered) return q.isRight() ? Theme.optionRight() : Theme.optionWrong();
            return i == selected ? Theme.primary() : Theme.secondary();
        }

        float fontSize(float avail) {
            FontRenderContext frc = new FontRenderContext(new AffineTransform(), true, true);
            float s = 24;
            while (s > 15) {
                Font f = Theme.font(700, s);
                if (f.getStringBounds(text, frc).getWidth() <= avail) return s;
                s -= 1;
            }
            return 15;
        }

        RichText rt(float width) {
            float avail = width - 84 * Theme.scale() - 10;
            return new RichText(text, Color.WHITE, 700, fontSize(avail)).shadow(false);
        }

        @Override
        public float measure(float width) {
            float avail = width - 84 * Theme.scale() - 10;
            return Math.max(40 * Theme.scale(), rt(width).layout(avail) + 10);
        }

        @Override
        public void paint(Graphics2D g) {
            Color c = color();
            if (hoverT > 0.01f && clickable()) c = Theme.mix(c, Color.WHITE, 0.1 * hoverT);
            Fx.box(g, x, y, w, h, 20, c, true, false, Theme.buttonBorder());
            float pw = 76 * Theme.scale();
            Color pill = Theme.dark && !Theme.highContrast ? new Color(255, 232, 244, 235) : new Color(255, 255, 255, 230);
            Fx.box(g, x, y, pw, h, 20, pill, true, false, null);
            RichText letter = UI.center(String.valueOf((char) ('A' + i)), q.answered ? c : (i == selected ? Theme.primary() : Theme.secondary()), 700, 24).shadow(false);
            float lh = letter.layout(pw);
            letter.paint(g, x, y + (h - lh) / 2, pw);
            float avail = w - 84 * Theme.scale() - 10;
            RichText t = rt(w);
            float th = t.layout(avail);
            t.paint(g, x + 84 * Theme.scale(), y + (h - th) / 2, avail);
        }
    }
}
