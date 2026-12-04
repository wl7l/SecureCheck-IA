package br.com.securecheck.screens;

import br.com.securecheck.app.App;
import br.com.securecheck.data.Analysis;
import br.com.securecheck.ui.Assets;
import br.com.securecheck.ui.Fx;
import br.com.securecheck.ui.Nodes;
import br.com.securecheck.ui.RichText;
import br.com.securecheck.ui.Screen;
import br.com.securecheck.ui.Theme;

import java.awt.Color;
import java.awt.Graphics2D;
import java.awt.geom.Arc2D;
import java.awt.BasicStroke;

/**
 * Tela "Verificando" (fundo cinza). Chama a IA em segundo plano e,
 * quando termina, vai para a tela de resultado (verde, vermelho ou amarelo).
 */
public class VerifyingScreen extends Screen {

    private final App app;
    private final Target target;
    private float t;
    private boolean done;
    private Nodes.Custom bar;
    private static final String[] STEPS = {"Verificando", "Lendo o conteúdo", "Procurando sinais de golpe", "Consultando a IA", "Quase lá"};

    public VerifyingScreen(App app, Target target) {
        this.app = app;
        this.target = target;
        this.tab = 0;
        this.bg = Assets.Bg.GRAY;
    }

    @Override
    protected void build(Nodes.Column c) {
        c.add(UI.gap(Theme.bigText ? 170 : 238));
        c.add(FileSelectedScreen.targetCard(target, target.isText() ? null : "Arquivo selecionado:\n"));
        c.add(UI.gap(11));
        // barra de vidro "Verificando" com pontinhos animados
        bar = new Nodes.Custom(w -> 51f * (Theme.bigText ? 1.1f : 1f), g -> paintBar(g));
        bar.animated = true;
        c.add(bar);
    }

    private void paintBar(Graphics2D g) {
        Nodes.Custom n = bar;
        float x = n.x, y = n.y, w = n.w, h = n.h;
        Fx.glass(g, x, y, w, h);
        // brilho passando (efeito de "carregando")
        float p = (t * 0.6f) % 1f;
        java.awt.Shape old = g.getClip();
        g.clip(Fx.rr(x, y, w, h, 20));
        float sx = x - 120 + (w + 240) * p;
        g.setPaint(new java.awt.LinearGradientPaint(sx - 60, 0, sx + 60, 0, new float[]{0, 0.5f, 1},
                new Color[]{new Color(255, 255, 255, 0), new Color(255, 255, 255, Theme.dark ? 40 : 110), new Color(255, 255, 255, 0)}));
        g.fillRect((int) x, (int) y, (int) w, (int) h);
        g.setClip(old);
        String step = STEPS[Math.min(STEPS.length - 1, (int) (t / 2.2f))];
        int dots = ((int) (t * 3)) % 4;
        // diminui a fonte até o texto (com os 3 pontinhos) caber numa linha só
        float avail = w - 84;
        float size = 24;
        java.awt.font.FontRenderContext frc = new java.awt.font.FontRenderContext(null, true, true);
        while (size > 13 && Theme.fixedFont(700, Theme.fs(size)).getStringBounds(step + "...", frc).getWidth() > avail) size -= 1;
        RichText rt = new RichText(step + ".".repeat(dots) + " ".repeat(3 - dots), Theme.deepText(), 700, size).align(RichText.Align.CENTER);
        float th = rt.layout(avail + 20);
        rt.paint(g, x + 30, y + (h - th) / 2, avail + 20);
        // pequeno círculo girando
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
        if (done) return;
        boolean easy = app.store.easy;
        long start = System.currentTimeMillis();
        app.async(() -> {
            Analysis a = target.isText()
                    ? app.ai.analyzeText(target.text, target.extraInfo, easy)
                    : app.ai.analyzeFile(target.file, target.extraInfo, easy);
            // o protótipo mostra "Verificando" por um tempinho: garante pelo menos 1,6 s
            long el = System.currentTimeMillis() - start;
            if (el < 1600) try { Thread.sleep(1600 - el); } catch (InterruptedException ignored) { }
            return a;
        }, a -> {
            done = true;
            if (target.replaceId != null) a.id = target.replaceId;
            app.store.addAnalysis(a);
            if (app.view.current() == this) app.go(new ResultScreen(app, a, false, false), 0);
            else app.view.toast("Verificação concluída: " + a.verdictWord() + ". Veja no Histórico.");
        });
    }
}
