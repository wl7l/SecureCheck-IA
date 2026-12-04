package br.com.securecheck.screens;

import br.com.securecheck.app.App;
import br.com.securecheck.data.QuizRecord;
import br.com.securecheck.ui.Assets;
import br.com.securecheck.ui.Nodes;
import br.com.securecheck.ui.RichText;
import br.com.securecheck.ui.Screen;
import br.com.securecheck.ui.Theme;

import java.awt.Color;
import java.text.SimpleDateFormat;
import java.util.Date;

/** "Últimos quizzes" (frame 16) e o detalhe de um quiz (frame 17). */
public class QuizHistoryScreen extends Screen {

    private final App app;
    private final QuizRecord detail;

    public QuizHistoryScreen(App app) {
        this(app, null);
    }

    public QuizHistoryScreen(App app, QuizRecord detail) {
        this.app = app;
        this.detail = detail;
        this.title = "Estudos";
        this.tab = 1;
        this.headerTop = 109;
        this.headerGap = detail == null ? 30 : 30;
        this.bg = detail == null ? Assets.Bg.PINK : detail.good() ? Assets.Bg.GREEN : Assets.Bg.RED;
    }

    @Override
    protected void buildHeader(Nodes.Column h) {
        h.padX = 15;
        Nodes.Box b = UI.glassText(UI.center("Últimos quizzes", Theme.accentText(), 700, 24), 51, 12, 8);
        b.fixedW = 364;
        b.alignX = 0;
        h.add(b);
    }

    @Override
    protected void build(Nodes.Column c) {
        if (detail != null) {
            buildDetail(c);
            return;
        }
        if (app.store.quizzes.isEmpty()) {
            c.add(UI.gap(150));
            c.add(UI.text("Você ainda não fez nenhum quiz. Que tal começar agora? Seus resultados vão aparecer aqui.",
                    Theme.text(), 700, 18, RichText.Align.CENTER));
            return;
        }
        boolean first = true;
        for (QuizRecord r : app.store.quizzes) {
            if (!first) c.add(UI.gap(14));
            first = false;
            RichText rt = new RichText(r.theme + "\n", Theme.text(), 700, 24).align(RichText.Align.CENTER).shadow(false);
            rt.add(r.correct() + " acerto" + (r.correct() == 1 ? "" : "s"), r.good() ? Theme.SCORE_GOOD : Theme.SCORE_BAD, 700, 24);
            rt.add(" de " + r.total(), Theme.text(), 700, 24);
            Nodes.Box b = UI.glassText(rt, 77, 14, 8);
            b.onClick = () -> app.go(new QuizHistoryScreen(app, r), 1);
            c.add(b);
        }
    }

    @Override
    protected void buildFooter(Nodes.Column f) {
        if (detail == null) f.add(UI.secondary("Voltar", () -> app.go(new QuizMenuScreen(app), -1)));
    }

    private void buildDetail(Nodes.Column c) {
        RichText head = new RichText("Tema: " + detail.theme + "\n", Color.WHITE, 700, 23).align(RichText.Align.CENTER);
        head.add("Teste realizado no dia " + new SimpleDateFormat("dd/MM").format(new Date(detail.date)), Color.WHITE, 400, 23);
        Nodes.Box hb = new Nodes.Box(Nodes.Style.DEEP, new Nodes.Text(head));
        hb.minH = 100;
        c.add(hb);
        c.add(UI.gap(15));
        c.add(UI.deepBar(QuizResultScreen.scoreText(detail)));
        c.add(UI.gap(10));
        c.add(UI.glassText(UI.center(detail.feedback.isEmpty() ? "Sem feedback salvo para este quiz." : detail.feedback, Theme.text(), 700, 16), 148, 14, 20));
        c.add(UI.gap(10));
        c.add(UI.secondary("Voltar", () -> app.go(new QuizHistoryScreen(app), -1)));
        c.add(UI.gap(11));
        c.add(UI.primary("Revisar questões", () -> app.go(new QuizScreen(app, detail, 0, true), 1)));
    }

    @Override
    public void onBack() {
        if (detail != null) app.go(new QuizHistoryScreen(app), -1);
        else app.go(new QuizMenuScreen(app), -1);
    }
}
