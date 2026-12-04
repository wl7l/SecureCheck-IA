package br.com.securecheck.screens;

import br.com.securecheck.app.App;
import br.com.securecheck.data.Material;
import br.com.securecheck.ui.Assets;
import br.com.securecheck.ui.Nodes;
import br.com.securecheck.ui.RichText;
import br.com.securecheck.ui.Screen;
import br.com.securecheck.ui.Theme;

import java.awt.BasicStroke;
import java.awt.Color;
import java.awt.Graphics2D;
import java.awt.geom.Ellipse2D;
import java.awt.geom.Path2D;
import java.util.List;

/** Estudos > Lições: a lista dos 10 materiais. */
public class LessonsScreen extends Screen {

    private final App app;
    static List<Material> materials;

    public LessonsScreen(App app) {
        this.app = app;
        this.title = "Estudos";
        this.tab = 1;
        this.headerTop = 109;
        this.headerGap = 27;
        this.bg = Assets.Bg.PINK;
        if (materials == null) materials = Material.loadAll();
    }

    /** As abas "Lições | Quiz" (a ativa fica rosa). */
    static Nodes.Row tabs(App app, boolean quiz) {
        Nodes.Row r = new Nodes.Row(10);
        Nodes.Button l = new Nodes.Button("Lições", quiz ? Nodes.Style.SECONDARY : Nodes.Style.PRIMARY, () -> {
            if (quiz) {
                app.studiesOnQuiz = false;
                app.go(new LessonsScreen(app), -1);
            }
        });
        Nodes.Button q = new Nodes.Button("Quiz", quiz ? Nodes.Style.PRIMARY : Nodes.Style.SECONDARY, () -> {
            if (!quiz) {
                app.studiesOnQuiz = true;
                app.go(new QuizMenuScreen(app), 1);
            }
        });
        r.add(l);
        r.add(q);
        return r;
    }

    @Override
    protected void buildHeader(Nodes.Column h) {
        h.add(tabs(app, false));
    }

    @Override
    protected void build(Nodes.Column c) {
        for (int i = 0; i < materials.size(); i++) {
            Material m = materials.get(i);
            if (i > 0) c.add(UI.gap(17));
            c.add(new LessonCard(m, app.store.readLessons.contains(m.id), () -> app.go(new LessonScreen(app, m), 1)));
        }
    }

    /** Cartão de vidro com o título da lição (e um "visto" quando já foi lida). */
    static class LessonCard extends Nodes.Box {
        final boolean read;
        final RichText normalRt, hoverRt;

        LessonCard(Material m, boolean read, Runnable open) {
            super(Nodes.Style.GLASS, new Nodes.Text(new RichText(m.title, Theme.lessonText(), 700, 24).align(RichText.Align.CENTER)));
            this.read = read;
            this.normalRt = ((Nodes.Text) content).rt;
            this.hoverRt = new RichText(m.title, !Theme.dark && !Theme.highContrast ? Theme.PURPLE : Theme.lessonText(), 700, 24).align(RichText.Align.CENTER);
            this.minH = 81;
            this.padX = 18;
            this.padY = 10;
            this.onClick = open;
        }

        @Override
        public void paint(Graphics2D g) {
            // no protótipo, ao passar o mouse o título fica num roxo mais escuro (#7a175a)
            ((Nodes.Text) content).rt = hoverT > 0.5f ? hoverRt : normalRt;
            super.paint(g);
            if (read) {
                float cx = x + w - 16, cy = y + 14;
                g.setColor(Theme.primary());
                g.fill(new Ellipse2D.Float(cx - 9, cy - 9, 18, 18));
                g.setColor(Color.WHITE);
                g.setStroke(new BasicStroke(2.4f, BasicStroke.CAP_ROUND, BasicStroke.JOIN_ROUND));
                Path2D p = new Path2D.Float();
                p.moveTo(cx - 4.5, cy);
                p.lineTo(cx - 1, cy + 3.5);
                p.lineTo(cx + 5, cy - 3.5);
                g.draw(p);
            }
        }
    }

    @Override
    public void onBack() {
        app.home();
    }
}
