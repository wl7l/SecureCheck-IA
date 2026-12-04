package br.com.securecheck.ui;

import javax.imageio.ImageIO;
import java.awt.AlphaComposite;
import java.awt.Color;
import java.awt.Graphics2D;
import java.awt.image.BufferedImage;
import java.io.InputStream;
import java.util.HashMap;
import java.util.Map;

/** Carrega as imagens da pasta resources/assets (com cache). */
public final class Assets {

    private static final Map<String, BufferedImage> CACHE = new HashMap<>();
    private static final Map<String, BufferedImage> TINTED = new HashMap<>();

    private Assets() { }

    public static BufferedImage img(String name) {
        return CACHE.computeIfAbsent(name, n -> {
            try (InputStream in = Assets.class.getResourceAsStream("/assets/" + n)) {
                if (in == null) return placeholder();
                return ImageIO.read(in);
            } catch (Exception e) {
                return placeholder();
            }
        });
    }

    private static BufferedImage placeholder() {
        BufferedImage b = new BufferedImage(4, 4, BufferedImage.TYPE_INT_ARGB);
        return b;
    }

    /** Pinta uma imagem (que usa só transparência) com a cor pedida. */
    public static BufferedImage tinted(String name, Color c) {
        String key = name + "#" + Integer.toHexString(c.getRGB());
        return TINTED.computeIfAbsent(key, k -> {
            BufferedImage src = img(name);
            BufferedImage out = new BufferedImage(src.getWidth(), src.getHeight(), BufferedImage.TYPE_INT_ARGB);
            Graphics2D g = out.createGraphics();
            g.drawImage(src, 0, 0, null);
            g.setComposite(AlphaComposite.SrcIn);
            g.setColor(c);
            g.fillRect(0, 0, src.getWidth(), src.getHeight());
            g.dispose();
            return out;
        });
    }

    /** Tipos de fundo de tela (as imagens de partículas do protótipo). */
    public enum Bg { PINK, GRAY, GREEN, RED, YELLOW }

    public static BufferedImage background(Bg bg) {
        String n = "bg_" + bg.name().toLowerCase() + (Theme.dark ? "_dark" : "") + ".jpg";
        return img(n);
    }
}
