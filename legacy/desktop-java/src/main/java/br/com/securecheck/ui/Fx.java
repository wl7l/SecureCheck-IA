package br.com.securecheck.ui;

import java.awt.AlphaComposite;
import java.awt.BasicStroke;
import java.awt.Color;
import java.awt.Composite;
import java.awt.Graphics2D;
import java.awt.RenderingHints;
import java.awt.Shape;
import java.awt.geom.AffineTransform;
import java.awt.geom.Rectangle2D;
import java.awt.geom.RoundRectangle2D;
import java.awt.image.BufferedImage;
import java.awt.image.ConvolveOp;
import java.awt.image.Kernel;
import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Efeitos visuais do protótipo:
 *  - sombra interna (inner-shadow 4,4 desfoque 4, preto 20%) que dá o efeito "afundado";
 *  - sombra projetada (drop-shadow 4,4 desfoque 4, preto 20%);
 *  - caixas arredondadas (raio 20) com tudo isso junto.
 *
 * As sombras são desenhadas uma vez numa imagem e guardadas em cache,
 * por isso a tela fica leve mesmo com muitos elementos.
 */
public final class Fx {

    private Fx() { }

    private static final int PAD = 10;
    private static final Map<String, BufferedImage> CACHE = new LinkedHashMap<String, BufferedImage>(256, 0.75f, true) {
        @Override
        protected boolean removeEldestEntry(Map.Entry<String, BufferedImage> e) {
            return size() > 900;
        }
    };

    public static void quality(Graphics2D g) {
        g.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_ON);
        g.setRenderingHint(RenderingHints.KEY_TEXT_ANTIALIASING, RenderingHints.VALUE_TEXT_ANTIALIAS_ON);
        g.setRenderingHint(RenderingHints.KEY_FRACTIONALMETRICS, RenderingHints.VALUE_FRACTIONALMETRICS_ON);
        g.setRenderingHint(RenderingHints.KEY_RENDERING, RenderingHints.VALUE_RENDER_QUALITY);
        g.setRenderingHint(RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BILINEAR);
        g.setRenderingHint(RenderingHints.KEY_STROKE_CONTROL, RenderingHints.VALUE_STROKE_PURE);
    }

    public static RoundRectangle2D rr(double x, double y, double w, double h, double r) {
        double rad = Math.min(r * 2, Math.min(w, h));
        return new RoundRectangle2D.Double(x, y, w, h, rad, rad);
    }

    /** Escala real do desenho (para as imagens das sombras ficarem nítidas). */
    private static double deviceScale(Graphics2D g) {
        AffineTransform t = g.getTransform();
        double s = Math.sqrt(t.getScaleX() * t.getScaleX() + t.getShearY() * t.getShearY());
        return Math.max(0.5, Math.round(s * 4) / 4.0);
    }

    /**
     * Desenha a sombra interna de uma forma.
     * @param key identifica a forma para o cache (ex.: "rr:300x100:20" ou o texto)
     */
    public static void innerShadow(Graphics2D g, Shape shape, String key, double alpha) {
        if (alpha <= 0) return;
        double s = deviceScale(g);
        Rectangle2D b = shape.getBounds2D();
        String k = "in|" + key + "|" + s + "|" + fmt(b.getWidth()) + "x" + fmt(b.getHeight());
        BufferedImage img = CACHE.get(k);
        if (img == null) {
            img = makeInner(shape, b, s);
            CACHE.put(k, img);
        }
        drawCached(g, img, b, s, alpha);
    }

    /** Sombra projetada para fora (embaixo/direita). */
    public static void dropShadow(Graphics2D g, Shape shape, String key, double alpha) {
        if (alpha <= 0) return;
        double s = deviceScale(g);
        Rectangle2D b = shape.getBounds2D();
        String k = "out|" + key + "|" + s + "|" + fmt(b.getWidth()) + "x" + fmt(b.getHeight());
        BufferedImage img = CACHE.get(k);
        if (img == null) {
            img = makeDrop(shape, b, s);
            CACHE.put(k, img);
        }
        drawCached(g, img, b, s, alpha);
    }

    private static String fmt(double d) {
        return Long.toString(Math.round(d * 10));
    }

    private static void drawCached(Graphics2D g, BufferedImage img, Rectangle2D b, double s, double alpha) {
        Composite old = g.getComposite();
        // respeita a transparência que já estava valendo (ex.: janela ou aviso sumindo)
        float base = old instanceof AlphaComposite ? ((AlphaComposite) old).getAlpha() : 1f;
        g.setComposite(AlphaComposite.getInstance(AlphaComposite.SRC_OVER, (float) Math.min(1, alpha) * base));
        AffineTransform t = g.getTransform();
        g.translate(b.getX() - PAD, b.getY() - PAD);
        g.scale(1 / s, 1 / s);
        g.drawImage(img, 0, 0, null);
        g.setTransform(t);
        g.setComposite(old);
    }

    private static Graphics2D prep(BufferedImage img, Rectangle2D b, double s) {
        Graphics2D g = img.createGraphics();
        quality(g);
        g.scale(s, s);
        g.translate(PAD - b.getX(), PAD - b.getY());
        return g;
    }

    private static BufferedImage makeInner(Shape shape, Rectangle2D b, double s) {
        int w = (int) Math.ceil((b.getWidth() + PAD * 2) * s);
        int h = (int) Math.ceil((b.getHeight() + PAD * 2) * s);
        // 1) tudo preto, menos a forma deslocada 4,4 (é a "parte de fora" que vira sombra)
        BufferedImage a = new BufferedImage(w, h, BufferedImage.TYPE_INT_ARGB);
        Graphics2D g = a.createGraphics();
        g.setColor(Color.BLACK);
        g.fillRect(0, 0, w, h);
        g.dispose();
        g = prep(a, b, s);
        g.setComposite(AlphaComposite.Clear);
        g.translate(4, 4);
        g.fill(shape);
        g.dispose();
        // 2) desfoca
        BufferedImage blurred = blur(a, 2.0 * s);
        // 3) recorta pela forma original
        BufferedImage out = new BufferedImage(w, h, BufferedImage.TYPE_INT_ARGB);
        g = prep(out, b, s);
        g.setColor(Color.WHITE);
        g.fill(shape);
        g.dispose();
        g = out.createGraphics();
        g.setComposite(AlphaComposite.SrcIn);
        g.drawImage(blurred, 0, 0, null);
        g.dispose();
        return out;
    }

    private static BufferedImage makeDrop(Shape shape, Rectangle2D b, double s) {
        int w = (int) Math.ceil((b.getWidth() + PAD * 2) * s);
        int h = (int) Math.ceil((b.getHeight() + PAD * 2) * s);
        BufferedImage a = new BufferedImage(w, h, BufferedImage.TYPE_INT_ARGB);
        Graphics2D g = prep(a, b, s);
        g.setColor(Color.BLACK);
        g.translate(4, 4);
        g.fill(shape);
        g.dispose();
        BufferedImage blurred = blur(a, 2.0 * s);
        // tira o que fica embaixo da própria forma (para não escurecer vidro transparente)
        g = prep(blurred, b, s);
        g.setComposite(AlphaComposite.Clear);
        g.fill(shape);
        g.dispose();
        return blurred;
    }

    /** Desfoque gaussiano simples (duas passadas: horizontal e vertical). */
    public static BufferedImage blur(BufferedImage src, double sigma) {
        if (sigma < 0.3) return src;
        int r = (int) Math.ceil(sigma * 3);
        float[] k = new float[r * 2 + 1];
        float sum = 0;
        for (int i = -r; i <= r; i++) {
            k[i + r] = (float) Math.exp(-(i * i) / (2 * sigma * sigma));
            sum += k[i + r];
        }
        for (int i = 0; i < k.length; i++) k[i] /= sum;
        ConvolveOp h = new ConvolveOp(new Kernel(k.length, 1, k), ConvolveOp.EDGE_NO_OP, null);
        ConvolveOp v = new ConvolveOp(new Kernel(1, k.length, k), ConvolveOp.EDGE_NO_OP, null);
        BufferedImage tmp = h.filter(src, null);
        return v.filter(tmp, null);
    }

    // ------------------------------------------------------------ caixas

    /**
     * Desenha uma caixa arredondada no estilo do protótipo.
     * @param fill  cor de dentro (pode ter transparência)
     * @param inner se tem a sombra interna
     * @param drop  se tem a sombra projetada
     * @param border cor da borda (ou null)
     */
    public static void box(Graphics2D g, double x, double y, double w, double h, double r,
                           Color fill, boolean inner, boolean drop, Color border) {
        RoundRectangle2D shape = rr(x, y, w, h, r);
        String key = "rr" + r;
        if (drop && !Theme.highContrast) dropShadow(g, shape, key, Theme.dark ? 0.45 : 0.2);
        if (fill != null) {
            g.setColor(fill);
            g.fill(shape);
        }
        if (inner) innerShadow(g, shape, key, Theme.innerShadowAlpha());
        if (border != null) {
            g.setColor(border);
            float bw = Theme.borderWidth();
            g.setStroke(new BasicStroke(bw));
            g.draw(rr(x + bw / 2, y + bw / 2, w - bw, h - bw, Math.max(0, r - bw / 2)));
        }
    }

    /** Caixa de "vidro" (branco 60% + sombra interna), a mais usada no app. */
    public static void glass(Graphics2D g, double x, double y, double w, double h) {
        box(g, x, y, w, h, 20, Theme.glass(), true, false, Theme.glassBorder());
    }

    /** Desenha uma imagem cobrindo a área toda (corta o excesso, mantém proporção). */
    public static void cover(Graphics2D g, BufferedImage img, double x, double y, double w, double h) {
        double s = Math.max(w / img.getWidth(), h / img.getHeight());
        double iw = img.getWidth() * s, ih = img.getHeight() * s;
        Shape old = g.getClip();
        g.clip(new Rectangle2D.Double(x, y, w, h));
        g.drawImage(img, (int) Math.round(x + (w - iw) / 2), (int) Math.round(y + (h - ih) / 2),
                (int) Math.round(iw), (int) Math.round(ih), null);
        g.setClip(old);
    }

    private static final Map<String, BufferedImage> SCALED = new java.util.HashMap<>();

    /** Igual ao cover, mas guarda a imagem já redimensionada (o fundo é desenhado toda hora). */
    public static void coverCached(Graphics2D g, BufferedImage img, String key, double w, double h) {
        double s = deviceScale(g);
        String k = key + "|" + s;
        BufferedImage c = SCALED.get(k);
        if (c == null) {
            if (SCALED.size() > 12) SCALED.clear();
            c = new BufferedImage((int) Math.ceil(w * s), (int) Math.ceil(h * s), BufferedImage.TYPE_INT_RGB);
            Graphics2D cg = c.createGraphics();
            quality(cg);
            cg.scale(s, s);
            cover(cg, img, 0, 0, w, h);
            cg.dispose();
            SCALED.put(k, c);
        }
        AffineTransform t = g.getTransform();
        g.scale(1 / s, 1 / s);
        g.drawImage(c, 0, 0, null);
        g.setTransform(t);
    }

    /** Desenha uma imagem inteira dentro da área (sem cortar). */
    public static void contain(Graphics2D g, BufferedImage img, double x, double y, double w, double h) {
        double s = Math.min(w / img.getWidth(), h / img.getHeight());
        double iw = img.getWidth() * s, ih = img.getHeight() * s;
        g.drawImage(img, (int) Math.round(x + (w - iw) / 2), (int) Math.round(y + (h - ih) / 2),
                (int) Math.round(iw), (int) Math.round(ih), null);
    }

    /** Desenha imagem com cantos arredondados. */
    public static void roundedImage(Graphics2D g, BufferedImage img, double x, double y, double w, double h, double r) {
        Shape old = g.getClip();
        g.clip(rr(x, y, w, h, r));
        cover(g, img, x, y, w, h);
        g.setClip(old);
    }

    public static double ease(double t) {
        t = Math.max(0, Math.min(1, t));
        return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    }

    public static double easeOut(double t) {
        t = Math.max(0, Math.min(1, t));
        return 1 - Math.pow(1 - t, 3);
    }
}
