package br.com.securecheck.ui;

import java.awt.AlphaComposite;
import java.awt.BasicStroke;
import java.awt.Color;
import java.awt.Composite;
import java.awt.Graphics2D;
import java.awt.Shape;
import java.awt.geom.AffineTransform;
import java.awt.geom.Point2D;
import java.awt.geom.Rectangle2D;
import java.awt.image.BufferedImage;
import java.util.function.Consumer;
import java.util.function.Function;
import java.util.function.Supplier;

/** Todos os tipos de elementos usados para montar as telas. */
public final class Nodes {

    private Nodes() { }

    // =================================================================== Column

    /** Coluna: empilha os filhos de cima para baixo. */
    public static class Column extends Node {
        public float gap;
        public float padX, padTop, padBottom;

        public Column(float gap) {
            this.gap = gap;
        }

        public Column pad(float x, float top, float bottom) {
            padX = x;
            padTop = top;
            padBottom = bottom;
            return this;
        }

        @Override
        public float measure(float width) {
            float inner = width - padX * 2;
            float hh = padTop;
            boolean first = true;
            for (Node c : children) {
                if (!c.visible) continue;
                if (!first) hh += gap;
                first = false;
                float cw = c.fixedW > 0 ? Math.min(c.fixedW, width) : inner;
                hh += c.measure(cw);
            }
            return hh + padBottom;
        }

        @Override
        public void layout(float x, float y, float width) {
            this.x = x;
            this.y = y;
            this.w = width;
            float inner = width - padX * 2;
            float cy = y + padTop;
            boolean first = true;
            for (Node c : children) {
                if (!c.visible) continue;
                if (!first) cy += gap;
                first = false;
                float cw = c.fixedW > 0 ? Math.min(c.fixedW, width) : inner;
                float cx = cw > inner ? x + (width - cw) * c.alignX : x + padX + (inner - cw) * c.alignX;
                c.layout(cx, cy, cw);
                cy += c.h;
            }
            this.h = cy - y + padBottom;
        }

        @Override
        public void paint(Graphics2D g) {
            paintChildren(g);
        }
    }

    // =================================================================== Row

    /** Linha: coloca os filhos lado a lado, dividindo a largura pelos pesos. */
    public static class Row extends Node {
        public float gap;
        private final java.util.List<Float> weights = new java.util.ArrayList<>();

        public Row(float gap) {
            this.gap = gap;
        }

        public <T extends Node> T add(T n, float weight) {
            weights.add(weight);
            return super.add(n);
        }

        @Override
        public <T extends Node> T add(T n) {
            return add(n, 1f);
        }

        private float[] widths(float width) {
            float total = 0;
            for (float wt : weights) total += wt;
            float avail = width - gap * (children.size() - 1);
            float[] ws = new float[children.size()];
            for (int i = 0; i < ws.length; i++) ws[i] = avail * weights.get(i) / total;
            return ws;
        }

        @Override
        public float measure(float width) {
            float[] ws = widths(width);
            float m = 0;
            for (int i = 0; i < children.size(); i++) m = Math.max(m, children.get(i).measure(ws[i]));
            return m;
        }

        @Override
        public void layout(float x, float y, float width) {
            this.x = x;
            this.y = y;
            this.w = width;
            float[] ws = widths(width);
            float hh = measure(width);
            float cx = x;
            for (int i = 0; i < children.size(); i++) {
                Node c = children.get(i);
                c.layout(cx, y, ws[i]);
                // todos da linha ficam com a mesma altura
                c.h = Math.max(c.h, hh);
                if (c instanceof Box) ((Box) c).relayoutContent();
                cx += ws[i] + gap;
            }
            this.h = hh;
        }

        @Override
        public void paint(Graphics2D g) {
            paintChildren(g);
        }
    }

    // =================================================================== Spacer

    public static class Spacer extends Node {
        public float size;
        public boolean scales;

        public Spacer(float size) {
            this.size = size;
        }

        @Override
        public float measure(float width) {
            return size;
        }

        @Override
        public void paint(Graphics2D g) { }
    }

    // =================================================================== Text

    /** Bloco de texto com quebra de linha. */
    public static class Text extends Node {
        public RichText rt;
        public float padX, padY;

        public Text(RichText rt) {
            this.rt = rt;
        }

        public Text pad(float px, float py) {
            padX = px;
            padY = py;
            return this;
        }

        @Override
        public float measure(float width) {
            return rt.layout(width - padX * 2) + padY * 2;
        }

        @Override
        public void paint(Graphics2D g) {
            rt.paint(g, x + padX, y + padY, w - padX * 2);
        }
    }

    // =================================================================== Box

    /** Estilos de caixa vistos no protótipo. */
    public enum Style { GLASS, DEEP, DEEP_GLASS, PRIMARY, SECONDARY, WHITE_PILL, CUSTOM, NONE }

    /**
     * Caixa arredondada (raio 20) com conteúdo dentro.
     * É a base dos cartões de vidro, dos botões e das barras de resultado.
     */
    public static class Box extends Node {
        public Style style;
        public Color custom;
        public Node content;
        public float padX = 16, padY = 11;
        public float minH = 51;
        public float radius = 20;
        public boolean innerShadow = true;
        public boolean dropShadow = false;
        public BufferedImage icon;
        public float iconW, iconH, iconX, iconGap = 18;
        /** O conteúdo fica centralizado na vertical. */
        public boolean centerV = true;
        public Supplier<Color> fillSupplier;

        public Box(Style style, Node content) {
            this.style = style;
            setContent(content);
        }

        public void setContent(Node c) {
            this.content = c;
            children.clear();
            if (c != null) add(c);
        }

        public Box icon(BufferedImage img, float w, float h, float x) {
            this.icon = img;
            this.iconW = w;
            this.iconH = h;
            this.iconX = x;
            return this;
        }

        public Box minH(float m) {
            this.minH = m;
            return this;
        }

        public Box pad(float px, float py) {
            this.padX = px;
            this.padY = py;
            return this;
        }

        private float contentLeft() {
            return icon != null ? iconX + iconW * Theme.scale() + iconGap : padX;
        }

        @Override
        public float measure(float width) {
            float cw = width - contentLeft() - padX;
            float ch = content == null ? 0 : content.measure(cw);
            float ih = icon != null ? iconH * Theme.scale() + 20 : 0;
            return Math.max(Math.max(minH * (minH > 60 ? 1 : Theme.scale() > 1 ? 1.08f : 1), ch + padY * 2), ih);
        }

        @Override
        public void layout(float x, float y, float width) {
            this.x = x;
            this.y = y;
            this.w = width;
            this.h = measure(width);
            relayoutContent();
        }

        public void relayoutContent() {
            if (content == null) return;
            float cl = contentLeft();
            float cw = w - cl - padX;
            float ch = content.measure(cw);
            float cy = centerV ? y + (h - ch) / 2 : y + padY;
            content.layout(x + cl, cy, cw);
        }

        public Color fill() {
            if (fillSupplier != null) return fillSupplier.get();
            switch (style) {
                case GLASS: return Theme.glass();
                case DEEP: return Theme.deep();
                case DEEP_GLASS: return Theme.alpha(Theme.deep(), Theme.highContrast ? 1 : 0.6);
                case PRIMARY: return enabled ? Theme.primary() : Theme.deep();
                case SECONDARY: return enabled ? Theme.secondary() : Theme.deep();
                case WHITE_PILL: return Theme.dark ? new Color(255, 230, 242, 235) : new Color(255, 255, 255, 230);
                case CUSTOM: return custom;
                default: return null;
            }
        }

        protected Color border() {
            if (style == Style.GLASS) return Theme.glassBorder();
            if (style == Style.NONE) return null;
            return Theme.buttonBorder();
        }

        @Override
        public void paint(Graphics2D g) {
            AffineTransform t = g.getTransform();
            if (pressT > 0.01f && clickable()) {
                float s = 1 - 0.03f * pressT;
                g.translate(x + w / 2, y + h / 2);
                g.scale(s, s);
                g.translate(-(x + w / 2), -(y + h / 2));
            }
            Color f = fill();
            if (f != null && clickable() && hoverT > 0.01f) f = Theme.mix(f, Color.WHITE, 0.12 * hoverT);
            if (style != Style.NONE)
                Fx.box(g, x, y, w, h, radius, f, innerShadow, dropShadow, border());
            if (icon != null) {
                float iw = iconW * Theme.scale(), ih = iconH * Theme.scale();
                Fx.dropShadow(g, new Rectangle2D.Float(x + iconX + 6, y + (h - ih) / 2 + 6, iw - 12, ih - 12), "icon", 0.15);
                g.drawImage(icon, Math.round(x + iconX), Math.round(y + (h - ih) / 2), Math.round(iw), Math.round(ih), null);
            }
            paintChildren(g);
            g.setTransform(t);
        }
    }

    // =================================================================== Button

    /** Botão do protótipo: caixa colorida com texto branco 24 bold centralizado. */
    public static class Button extends Box {
        public final Text label;

        public Button(String text, Style style, Runnable onClick) {
            this(text, style, 24, onClick);
        }

        public Button(String text, Style style, float size, Runnable onClick) {
            super(style, null);
            label = new Text(new RichText(text, Color.WHITE, 700, size).align(RichText.Align.CENTER).shadow(false));
            setContent(label);
            this.onClick = onClick;
            this.padX = 12;
            this.padY = 8;
        }

        public Button text(String t) {
            label.rt = new RichText(t, Color.WHITE, 700, label.rt == null ? 24 : 24).align(RichText.Align.CENTER).shadow(false);
            return this;
        }
    }

    // =================================================================== Image

    /** Imagem com proporção fixa e cantos arredondados. */
    public static class Img extends Node {
        public BufferedImage img;
        public float ratio; // altura / largura
        public float radius = 20;
        public boolean contain;

        public Img(BufferedImage img, float radius) {
            this.img = img;
            this.radius = radius;
            this.ratio = img.getHeight() / (float) img.getWidth();
        }

        @Override
        public float measure(float width) {
            return width * ratio;
        }

        @Override
        public void paint(Graphics2D g) {
            if (contain) Fx.contain(g, img, x, y, w, h);
            else Fx.roundedImage(g, img, x, y, w, h, radius);
        }
    }

    // =================================================================== Custom

    /** Nó desenhado "na mão" (para coisas especiais, como o testador de senha). */
    public static class Custom extends Node {
        public Function<Float, Float> measurer;
        public Consumer<Graphics2D> painter;
        public boolean animated;

        public Custom(Function<Float, Float> measurer, Consumer<Graphics2D> painter) {
            this.measurer = measurer;
            this.painter = painter;
        }

        @Override
        public float measure(float width) {
            return measurer.apply(width);
        }

        @Override
        public void paint(Graphics2D g) {
            painter.accept(g);
            paintChildren(g);
        }

        @Override
        public boolean tick(float dt) {
            boolean a = super.tick(dt);
            return a || animated;
        }
    }

    // =================================================================== Scroll

    /**
     * Área com rolagem (roda do mouse ou arrastar). Mostra a barrinha
     * rosa de rolagem igual à do leitor de lições do protótipo.
     */
    public static class Scroll extends Node {
        public final Column inner;
        public float viewH;
        public float offset, target;
        public float contentH;
        public boolean showBar = true;
        public float barX = -1; // posição x da barra (relativa); -1 = na borda direita
        public boolean fill = false; // se true, ocupa exatamente viewH
        /** Centraliza o conteúdo na vertical quando ele é menor que a área. */
        public boolean centerWhenSmall = false;
        private float centerShift;
        public Runnable onReachEnd;
        private boolean reachedEnd;

        public Scroll(Column inner, float viewH) {
            this.inner = inner;
            this.viewH = viewH;
            add(inner);
        }

        @Override
        public float measure(float width) {
            return viewH;
        }

        @Override
        public void layout(float x, float y, float width) {
            this.x = x;
            this.y = y;
            this.w = width;
            this.h = viewH;
            contentH = inner.measure(width);
            centerShift = centerWhenSmall && contentH < viewH ? (viewH - contentH) / 2 : 0;
            inner.layout(x, y + centerShift, width);
            clamp();
        }

        public float maxOffset() {
            return Math.max(0, contentH - viewH);
        }

        private void clamp() {
            target = Math.max(0, Math.min(maxOffset(), target));
            offset = Math.max(0, Math.min(maxOffset(), offset));
        }

        public boolean canScroll() {
            return maxOffset() > 1;
        }

        public void scrollBy(float d) {
            target += d;
            clamp();
        }

        public void scrollTo(float v) {
            target = v;
            clamp();
        }

        @Override
        public Point2D.Float toChild(float px, float py) {
            return new Point2D.Float(px, py + offset);
        }

        @Override
        public Node pick(float px, float py) {
            if (!visible || !contains(px, py)) return null;
            return super.pick(px, py);
        }

        @Override
        public Scroll pickScroll(float px, float py) {
            if (!visible || !contains(px, py)) return null;
            Scroll inside = super.pickScroll(px, py);
            if (inside != null && inside.canScroll()) return inside;
            return canScroll() ? this : inside;
        }

        @Override
        public boolean tick(float dt) {
            boolean a = super.tick(dt);
            if (Math.abs(offset - target) > 0.3f) {
                offset += (target - offset) * Math.min(1, dt * 16);
                a = true;
            } else offset = target;
            if (!reachedEnd && onReachEnd != null && (offset >= maxOffset() - 4)) {
                reachedEnd = true;
                onReachEnd.run();
            }
            return a;
        }

        @Override
        public void paint(Graphics2D g) {
            Shape old = g.getClip();
            g.clip(new Rectangle2D.Float(x - 12, y, w + 24, h));
            AffineTransform t = g.getTransform();
            g.translate(0, -offset);
            inner.paint(g);
            g.setTransform(t);
            g.setClip(old);
            if (showBar && canScroll()) {
                float bh = Math.max(40, h * h / contentH);
                float by = y + (h - bh) * (offset / maxOffset());
                float bx = barX >= 0 ? x + barX : x + w + 4;
                Fx.box(g, bx, by, 6, bh, 3, Theme.scrollThumb(), true, false, null);
            }
        }
    }

    // =================================================================== Toggle

    /**
     * Linha dos Ajustes: cartão de vidro com o nome e o interruptor
     * (trilho 100x51 e bolinha 40x40) — roxo quando desligado, rosa ligado.
     */
    public static class ToggleRow extends Node {
        public RichText label;
        public float labelSize;
        public String labelText;
        public boolean on;
        public float knobT;
        public Consumer<Boolean> onChange;

        public ToggleRow(String text, float size, boolean on, Consumer<Boolean> onChange) {
            this.labelText = text;
            this.labelSize = size;
            restyle();
            this.on = on;
            this.knobT = on ? 1 : 0;
            this.onChange = onChange;
            this.onClick = () -> {
                this.on = !this.on;
                if (this.onChange != null) this.onChange.accept(this.on);
            };
        }

        /** Atualiza a cor do texto depois de mudar o tema. */
        public void restyle() {
            this.label = new RichText(labelText, Theme.accentText(), 700, labelSize);
        }

        @Override
        public float measure(float width) {
            return Math.max(51, label.layout(width - 140) + 22);
        }

        @Override
        public boolean tick(float dt) {
            boolean a = super.tick(dt);
            float t = on ? 1 : 0;
            if (Math.abs(knobT - t) > 0.005f) {
                knobT += (t - knobT) * Math.min(1, dt * 12);
                a = true;
            } else knobT = t;
            return a;
        }

        @Override
        public void paint(Graphics2D g) {
            Fx.glass(g, x, y, w, h);
            float lh = label.layout(w - 140);
            label.paint(g, x + 20, y + (h - lh) / 2, w - 140);
            float tx = x + w - 100, ty = y + (h - 51) / 2;
            Color off = Theme.highContrast ? (Theme.dark ? Theme.hex("#5b0a44") : Theme.hex("#3d0030")) : Theme.secondary();
            Color onC = Theme.primary();
            Color c = Theme.mix(off, onC, knobT);
            Fx.box(g, tx, ty, 100, 51, 20, Theme.alpha(c, Theme.highContrast ? 1 : 0.6), true, false, Theme.buttonBorder());
            float kx = tx + 5 + 50 * (float) Fx.ease(knobT);
            java.awt.geom.Ellipse2D knob = new java.awt.geom.Ellipse2D.Float(kx, ty + 5.5f, 40, 40);
            g.setColor(Theme.highContrast ? Color.WHITE : c);
            g.fill(knob);
            Fx.innerShadow(g, knob, "knob", Theme.innerShadowAlpha());
            if (Theme.highContrast) {
                g.setColor(c);
                g.setStroke(new BasicStroke(3));
                g.draw(knob);
            }
            if (hoverT > 0.01f) {
                Composite oc = g.getComposite();
                g.setComposite(AlphaComposite.getInstance(AlphaComposite.SRC_OVER, 0.08f * hoverT));
                g.setColor(Color.WHITE);
                g.fill(Fx.rr(x, y, w, h, 20));
                g.setComposite(oc);
            }
        }
    }

    // =================================================================== Input

    /**
     * Espaço reservado para uma caixa de digitação de verdade (JTextArea).
     * A PhoneView coloca o componente Swing exatamente em cima deste nó.
     */
    public static class Input extends Box {
        public final javax.swing.text.JTextComponent field;
        public String placeholder;
        public float fontSize = 16;

        public Input(javax.swing.text.JTextComponent field, String placeholder, float minH) {
            super(Style.DEEP_GLASS, null);
            this.field = field;
            this.placeholder = placeholder;
            this.minH = minH;
            this.innerShadow = true;
        }

        @Override
        public float measure(float width) {
            return minH * (Theme.bigText ? 1.25f : 1f);
        }

        @Override
        public void paint(Graphics2D g) {
            super.paint(g);
            if (field.getText().isEmpty() && placeholder != null) {
                RichText p = new RichText(placeholder, Theme.placeholder(), 400, fontSize).shadow(false);
                p.paint(g, x + 11, y + 14, w - 22);
            }
        }
    }
}
