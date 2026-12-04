package br.com.securecheck.ui;

import java.awt.Graphics2D;
import java.awt.geom.Point2D;
import java.util.ArrayList;
import java.util.List;

/**
 * Peça básica da interface (um "nó" da árvore de elementos da tela).
 *
 * Cada tela é montada como uma coluna de nós: textos, caixas, botões,
 * imagens... Todo nó sabe:
 *   - medir a própria altura para uma largura (measure);
 *   - se posicionar (layout);
 *   - se desenhar (paint);
 *   - responder ao clique (onClick).
 */
public abstract class Node {

    public float x, y, w, h;
    public boolean visible = true;
    public Node parent;
    public Runnable onClick;
    /** Largura fixa (0 = ocupa a largura disponível). */
    public float fixedW = 0;
    /** Alinhamento horizontal quando tem largura fixa: 0 esquerda, 0.5 centro, 1 direita. */
    public float alignX = 0.5f;

    // estado do mouse (com animação suave)
    public boolean hover, pressed;
    public float hoverT, pressT;
    public boolean enabled = true;

    protected final List<Node> children = new ArrayList<>();

    public List<Node> children() {
        return children;
    }

    public <T extends Node> T add(T n) {
        n.parent = this;
        children.add(n);
        return n;
    }

    public void clear() {
        children.clear();
    }

    /** Altura que o nó precisa para a largura dada. */
    public abstract float measure(float width);

    /** Posiciona o nó (e os filhos). */
    public void layout(float x, float y, float width) {
        this.x = x;
        this.y = y;
        this.w = width;
        this.h = measure(width);
    }

    public abstract void paint(Graphics2D g);

    public boolean clickable() {
        return onClick != null && enabled && visible;
    }

    /** Mostra a "mãozinha" do mouse. */
    public boolean wantsHandCursor() {
        return clickable();
    }

    public boolean contains(float px, float py) {
        return px >= x && px <= x + w && py >= y && py <= y + h;
    }

    /** Transforma um ponto da tela para o sistema de coordenadas dos filhos (rolagem). */
    public Point2D.Float toChild(float px, float py) {
        return new Point2D.Float(px, py);
    }

    /** Acha o nó clicável mais "de cima" que está embaixo do mouse. */
    public Node pick(float px, float py) {
        if (!visible || !contains(px, py)) return null;
        Point2D.Float c = toChild(px, py);
        for (int i = children.size() - 1; i >= 0; i--) {
            Node n = children.get(i).pick(c.x, c.y);
            if (n != null) return n;
        }
        return clickable() ? this : null;
    }

    /** Acha a área rolável mais interna embaixo do mouse. */
    public Nodes.Scroll pickScroll(float px, float py) {
        if (!visible || !contains(px, py)) return null;
        Point2D.Float c = toChild(px, py);
        for (int i = children.size() - 1; i >= 0; i--) {
            Nodes.Scroll s = children.get(i).pickScroll(c.x, c.y);
            if (s != null) return s;
        }
        return null;
    }

    /** Atualiza animações; devolve true se ainda está animando. */
    public boolean tick(float dt) {
        boolean anim = false;
        float th = hover && enabled ? 1 : 0;
        float tp = pressed && enabled ? 1 : 0;
        if (Math.abs(hoverT - th) > 0.01f) {
            hoverT += (th - hoverT) * Math.min(1, dt * 14);
            anim = true;
        } else hoverT = th;
        if (Math.abs(pressT - tp) > 0.01f) {
            pressT += (tp - pressT) * Math.min(1, dt * 22);
            anim = true;
        } else pressT = tp;
        for (Node c : children) anim |= c.tick(dt);
        return anim;
    }

    /** Desloca vertical acumulado das áreas roláveis acima deste nó. */
    public float scrollOffsetAbove() {
        float off = 0;
        Node p = parent;
        while (p != null) {
            if (p instanceof Nodes.Scroll) off += ((Nodes.Scroll) p).offset;
            p = p.parent;
        }
        return off;
    }

    public void paintChildren(Graphics2D g) {
        for (Node c : children) if (c.visible) c.paint(g);
    }
}
