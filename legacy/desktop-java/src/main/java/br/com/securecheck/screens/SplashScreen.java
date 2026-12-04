package br.com.securecheck.screens;

import br.com.securecheck.app.App;
import br.com.securecheck.ui.Assets;
import br.com.securecheck.ui.Fx;
import br.com.securecheck.ui.Nodes;
import br.com.securecheck.ui.Screen;
import br.com.securecheck.ui.Theme;

import java.awt.AlphaComposite;
import java.awt.Composite;
import java.awt.Graphics2D;
import java.awt.geom.AffineTransform;

/** Tela 01-Loading: logo do olho no meio e depois vai para a Home. */
public class SplashScreen extends Screen {

    private final App app;
    private float t;
    private boolean left;

    public SplashScreen(App app) {
        this.app = app;
        this.showNavbar = false;
        this.showTitle = false;
        this.tab = -1;
    }

    @Override
    protected void build(Nodes.Column c) { }

    @Override
    public boolean animating() {
        return !left;
    }

    @Override
    public boolean tick(float dt) {
        t += dt;
        if (t > 1.9f && !left) {
            left = true;
            app.later(() -> app.go(new HomeScreen(app), 0));
        }
        return super.tick(dt);
    }

    @Override
    public void paint(Graphics2D g) {
        ensure();
        g.setColor(Theme.screenBase());
        g.fillRect(0, 0, Theme.W, Theme.H);
        Composite oc = g.getComposite();
        if (!Theme.highContrast) {
            g.setComposite(AlphaComposite.getInstance(AlphaComposite.SRC_OVER, Theme.dark ? 0.8f : 0.375f));
            Fx.cover(g, Assets.background(Assets.Bg.PINK), 0, 0, Theme.W, Theme.H);
        }
        float e = (float) Fx.easeOut(Math.min(1, t / 0.7f));
        g.setComposite(AlphaComposite.getInstance(AlphaComposite.SRC_OVER, Math.max(0f, Math.min(1f, e))));
        AffineTransform old = g.getTransform();
        float s = 0.86f + 0.14f * e;
        g.translate(201, 437);
        g.scale(s, s);
        g.translate(-201, -437);
        Fx.contain(g, Assets.img(Theme.dark || (Theme.highContrast && Theme.dark) ? "logo_dark.png" : "logo.png"), 51, 337, 300, 200);
        g.setTransform(old);
        // três pontinhos de carregamento
        g.setComposite(AlphaComposite.getInstance(AlphaComposite.SRC_OVER, Math.max(0f, Math.min(1f, (t - 0.5f) * 2))));
        for (int i = 0; i < 3; i++) {
            double ph = Math.sin((t * 5) - i * 0.8);
            float r = 4 + (float) Math.max(0, ph) * 2;
            g.setColor(Theme.alpha(Theme.title(), 0.5 + 0.5 * Math.max(0, ph)));
            g.fill(new java.awt.geom.Ellipse2D.Float(186 + i * 15 - r, 590 - r, r * 2, r * 2));
        }
        g.setComposite(oc);
    }
}
