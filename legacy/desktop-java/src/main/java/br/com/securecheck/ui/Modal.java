package br.com.securecheck.ui;

import java.awt.Color;
import java.awt.Graphics2D;
import java.awt.geom.AffineTransform;

/**
 * Janelinha que abre por cima da tela (escolher tema do quiz,
 * confirmar "Limpar histórico", testador de senha...).
 * Fundo escurecido + cartão no meio, no mesmo estilo do app.
 */
public class Modal {

    public final Nodes.Column box;
    public Screen screen;
    public float t;          // 0..1 animação de entrada
    public boolean closing;
    public Runnable onClosed;
    public boolean dismissOnBackdrop = true;
    private final float width;
    private Nodes.Scroll scroll;

    public Modal(float width) {
        this.width = width;
        this.box = new Nodes.Column(12);
        box.pad(18, 20, 20);
    }

    public float boxX() {
        return (Theme.W - width) / 2;
    }

    public void layout() {
        float maxH = Theme.H - 160;
        float ch = box.measure(width);
        if (scroll == null) {
            scroll = new Nodes.Scroll(box, Math.min(ch, maxH));
            scroll.barX = width - 10;
        }
        scroll.viewH = Math.min(ch, maxH);
        float y = (Theme.H - scroll.viewH) / 2 - 20;
        scroll.layout(boxX(), y, width);
    }

    public Nodes.Scroll root() {
        layout();
        return scroll;
    }

    public boolean tick(float dt) {
        float target = closing ? 0 : 1;
        boolean anim = false;
        if (Math.abs(t - target) > 0.01f) {
            t += (target - t) * Math.min(1, dt * 14);
            anim = true;
        } else {
            t = target;
            if (closing && screen != null && screen.modal == this) {
                screen.modal = null;
                if (onClosed != null) onClosed.run();
                return true; // redesenha uma última vez (sem a janela)
            }
        }
        layout();
        anim |= scroll.tick(dt);
        return anim;
    }

    public boolean inside(float px, float py) {
        return scroll != null && scroll.contains(px, py);
    }

    public void paint(Graphics2D g) {
        layout();
        float e = (float) Fx.easeOut(t);
        g.setColor(new Color(20, 2, 14, (int) (150 * e)));
        g.fillRect(0, 0, Theme.W, Theme.H);
        AffineTransform old = g.getTransform();
        float cx = Theme.W / 2f, cy = scroll.y + scroll.h / 2;
        float s = 0.92f + 0.08f * e;
        g.translate(cx, cy + (1 - e) * 30);
        g.scale(s, s);
        g.translate(-cx, -cy);
        java.awt.Composite oc = g.getComposite();
        g.setComposite(java.awt.AlphaComposite.getInstance(java.awt.AlphaComposite.SRC_OVER, Math.max(0f, Math.min(1f, e))));
        Color bg = Theme.highContrast ? (Theme.dark ? Color.BLACK : Color.WHITE)
                : Theme.dark ? Theme.hex("#2a0820") : Theme.hex("#fff4f9");
        Fx.box(g, scroll.x, scroll.y, scroll.w, scroll.h, 24, bg, true, true, Theme.glassBorder());
        scroll.paint(g);
        g.setComposite(oc);
        g.setTransform(old);
    }
}
