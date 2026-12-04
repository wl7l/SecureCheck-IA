package br.com.securecheck.screens;

import br.com.securecheck.app.App;
import br.com.securecheck.data.QuizRecord;
import br.com.securecheck.ui.Assets;
import br.com.securecheck.ui.Nodes;
import br.com.securecheck.ui.RichText;
import br.com.securecheck.ui.Screen;
import br.com.securecheck.ui.Theme;

import java.awt.Color;

/**
 * Resultado do quiz (frame 24): "Você obteve X acertos de N" e o feedback
 * personalizado que a IA escreve olhando o que a pessoa errou e acertou.
 */
public class QuizResultScreen extends Screen {

    private final App app;
    private final QuizRecord rec;
    private boolean loading;
    private float t;

    public QuizResultScreen(App app, QuizRecord rec, boolean needFeedback) {
        this.app = app;
        this.rec = rec;
        this.loading = needFeedback;
        this.title = "Estudos";
        this.tab = 1;
        this.headerTop = 109;
        this.headerGap = 30;
        this.bg = rec.good() ? Assets.Bg.GREEN : Assets.Bg.RED;
    }

    @Override
    protected void buildHeader(Nodes.Column h) {
        h.padX = 15;
        Nodes.Box b = UI.glassText(UI.center("Resultado", Theme.accentText(), 700, 24), 51, 12, 8);
        b.fixedW = 364;
        b.alignX = 0;
        h.add(b);
    }

    static RichText scoreText(QuizRecord r) {
        Color score = r.good() ? Theme.SCORE_GOOD : Theme.SCORE_BAD;
        RichText rt = new RichText("Você obteve ", Color.WHITE, 700, 24).align(RichText.Align.CENTER);
        rt.add(r.correct() + " acerto" + (r.correct() == 1 ? "" : "s"), score, 700, 24);
        rt.add(" de " + r.total(), Color.WHITE, 700, 24);
        return rt;
    }

    @Override
    protected void build(Nodes.Column c) {
        c.add(UI.deepBar(scoreText(rec)));
        c.add(UI.gap(10));
        if (loading) {
            Nodes.Custom wait = new Nodes.Custom(w -> 150f, null);
            wait.animated = true;
            wait.painter = g -> {
                br.com.securecheck.ui.Fx.glass(g, wait.x, wait.y, wait.w, wait.h);
                int dots = ((int) (t * 3)) % 4;
                RichText rt = UI.center("Preparando seu feedback personalizado" + ".".repeat(dots), Theme.text(), 700, 16);
                float th = rt.layout(wait.w - 32);
                rt.paint(g, wait.x + 16, wait.y + (wait.h - th) / 2, wait.w - 32);
            };
            c.add(wait);
        } else {
            c.add(UI.glassText(new RichText(rec.feedback, Theme.text(), 700, 16).align(RichText.Align.JUSTIFY), 150, 19, 20));
        }
        c.add(UI.gap(15));
        c.add(UI.primary("Revisar questões", () -> app.go(new QuizScreen(app, rec, 0, true), 1)));
        c.add(UI.gap(11));
        c.add(UI.secondary("Voltar", () -> app.go(new QuizMenuScreen(app), -1)));
    }

    @Override
    public boolean animating() {
        return loading;
    }

    @Override
    public boolean tick(float dt) {
        t += dt;
        return super.tick(dt);
    }

    @Override
    public void onShow() {
        if (!loading) return;
        boolean easy = rec.easy;
        app.async(() -> app.ai.feedback(rec, easy), fb -> {
            rec.feedback = fb;
            app.store.saveQuizzes();
            loading = false;
            rebuild();
        });
    }

    @Override
    public void onBack() {
        app.go(new QuizMenuScreen(app), -1);
    }
}
