package br.com.securecheck.screens;

import br.com.securecheck.app.App;
import br.com.securecheck.data.QuizRecord;
import br.com.securecheck.ui.Assets;
import br.com.securecheck.ui.Fx;
import br.com.securecheck.ui.Nodes;
import br.com.securecheck.ui.RichText;
import br.com.securecheck.ui.Screen;
import br.com.securecheck.ui.Theme;

import java.awt.BasicStroke;
import java.awt.Graphics2D;
import java.awt.geom.Arc2D;

/** Enquanto a IA cria as perguntas novas. */
public class QuizLoadingScreen extends Screen {

    private final App app;
    private final String theme;
    private final int count;
    private float t;
    private boolean started;
    private Nodes.Custom bar;

    public QuizLoadingScreen(App app, String theme, int count) {
        this.app = app;
        this.theme = theme;
        this.count = count;
        this.title = "Estudos";
        this.tab = 1;
        this.centerContent = true;
        this.bg = Assets.Bg.GRAY;
    }

    @Override
    protected void build(Nodes.Column c) {
        c.add(UI.glassText(UI.center("Tema: " + theme + "\n" + count + " questões", Theme.accentText(), 700, 22), 80, 14, 12));
        c.add(UI.gap(14));
        bar = new Nodes.Custom(w -> 51f * Theme.scale(), g -> paintBar(g));
        bar.animated = true;
        c.add(bar);
        c.add(UI.gap(16));
        c.add(UI.text(app.ai.configured() ? "A inteligência artificial está criando perguntas novinhas para você."
                : "Separando perguntas do banco do app...", Theme.text(), 600, 15, RichText.Align.CENTER));
    }

    private void paintBar(Graphics2D g) {
        float x = bar.x, y = bar.y, w = bar.w, h = bar.h;
        Fx.glass(g, x, y, w, h);
        int dots = ((int) (t * 3)) % 4;
        RichText rt = UI.center("Criando seu quiz" + ".".repeat(dots) + " ".repeat(3 - dots), Theme.deepText(), 700, Theme.bigText ? 19 : 22);
        float th = rt.layout(w - 64);
        rt.paint(g, x + 22, y + (h - th) / 2, w - 64);
        g.setStroke(new BasicStroke(3.5f, BasicStroke.CAP_ROUND, BasicStroke.JOIN_ROUND));
        g.setColor(Theme.alpha(Theme.deepText(), 0.25));
        g.drawOval((int) (x + w - 40), (int) (y + h / 2 - 11), 22, 22);
        g.setColor(Theme.title());
        g.draw(new Arc2D.Float(x + w - 40, y + h / 2 - 11, 22, 22, -t * 360, 100, Arc2D.OPEN));
    }

    @Override
    public boolean animating() {
        return true;
    }

    @Override
    public boolean tick(float dt) {
        t += dt;
        return super.tick(dt);
    }

    @Override
    public void onShow() {
        if (started) return;
        started = true;
        boolean easy = app.store.easy;
        app.async(() -> app.ai.makeQuiz(theme, count, easy), res -> {
            QuizRecord r = new QuizRecord();
            r.theme = theme;
            r.easy = easy;
            r.questions = res.questions;
            if (app.view.current() != this) return;
            if (r.questions.isEmpty()) {
                app.view.toast("Não consegui criar o quiz agora. Tente de novo.");
                app.go(new QuizMenuScreen(app), -1);
                return;
            }
            app.go(new QuizScreen(app, r), 1);
            if (res.offline && app.ai.configured()) app.view.toast("IA indisponível (" + res.note + "). Usei o banco de perguntas.");
        });
    }

    @Override
    public void onBack() {
        app.go(new QuizMenuScreen(app), -1);
    }
}
