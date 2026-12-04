package br.com.securecheck.ui;

import java.awt.Font;
import java.io.InputStream;
import java.util.HashMap;
import java.util.Map;

/**
 * Carrega a fonte do protótipo (Inter Tight) que vem dentro do projeto,
 * assim o app fica igual em qualquer computador.
 */
public final class Fonts {

    private static final Map<Integer, Font> BASE = new HashMap<>();
    private static final Map<String, Font> CACHE = new HashMap<>();

    private Fonts() { }

    private static Font base(int weight) {
        int w = weight <= 450 ? 400 : weight <= 550 ? 500 : weight <= 650 ? 600 : weight <= 750 ? 700 : 800;
        return BASE.computeIfAbsent(w, k -> {
            try (InputStream in = Fonts.class.getResourceAsStream("/assets/InterTight-" + k + ".ttf")) {
                if (in == null) throw new IllegalStateException("fonte não encontrada");
                return Font.createFont(Font.TRUETYPE_FONT, in);
            } catch (Exception e) {
                // Se der problema, usa uma fonte do sistema.
                return new Font(Font.SANS_SERIF, k >= 600 ? Font.BOLD : Font.PLAIN, 12);
            }
        });
    }

    public static Font get(int weight, float size) {
        String key = weight + ":" + size;
        return CACHE.computeIfAbsent(key, k -> base(weight).deriveFont(size));
    }
}
