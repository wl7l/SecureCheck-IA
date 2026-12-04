package br.com.securecheck.ui;

import java.awt.Color;
import java.awt.Font;

/**
 * Todas as cores e tamanhos do app num lugar só.
 *
 * As cores vieram direto do protótipo do Penpot (quadro "CORES"):
 *   #c82a7c rosa principal    #7a175a roxo dos botões    #4a0a3a roxo escuro
 *   #8c1c60 texto             #b02370 texto das lições   #2c051f quase preto
 *   #5e0f45  #f23798 (rosa vivo)  #84ad8f verde "Seguro"  #b76b5e vermelho "Perigoso"
 *
 * Os Ajustes (modo escuro, alto contraste, texto maior e modo fácil)
 * só mudam as variáveis estáticas abaixo; cada tela pergunta ao Theme
 * qual cor usar na hora de desenhar.
 */
public final class Theme {

    private Theme() { }

    // ------------------------------------------------------------ ajustes
    public static boolean dark = false;
    public static boolean highContrast = false;
    public static boolean bigText = false;
    public static boolean easy = false;

    /** Tamanho "lógico" da tela do celular no protótipo. */
    public static final int W = 402;
    public static final int H = 874;

    // ------------------------------------------------------------ paleta
    public static final Color PINK = hex("#c82a7c");
    public static final Color PURPLE = hex("#7a175a");
    public static final Color DEEP = hex("#4a0a3a");
    public static final Color TEXT = hex("#8c1c60");
    public static final Color LESSON = hex("#b02370");
    public static final Color ALMOST_BLACK = hex("#2c051f");
    public static final Color MID = hex("#5e0f45");
    public static final Color HOT = hex("#f23798");
    public static final Color SAFE = hex("#84ad8f");
    public static final Color DANGER = hex("#b76b5e");
    public static final Color WARN = hex("#d9a13b");
    public static final Color SCORE_GOOD = hex("#46ea72");
    public static final Color SCORE_BAD = hex("#ff6d55");
    public static final Color WHITE = Color.WHITE;

    public static Color hex(String h) {
        return new Color(Integer.parseInt(h.substring(1), 16));
    }

    public static Color alpha(Color c, double a) {
        return new Color(c.getRed(), c.getGreen(), c.getBlue(), (int) Math.round(Math.max(0, Math.min(1, a)) * 255));
    }

    public static Color mix(Color a, Color b, double t) {
        t = Math.max(0, Math.min(1, t));
        return new Color(
                (int) (a.getRed() + (b.getRed() - a.getRed()) * t),
                (int) (a.getGreen() + (b.getGreen() - a.getGreen()) * t),
                (int) (a.getBlue() + (b.getBlue() - a.getBlue()) * t),
                (int) (a.getAlpha() + (b.getAlpha() - a.getAlpha()) * t));
    }

    // ------------------------------------------------------------ cores por função

    /** Cor dos títulos grandes ("SecureCheck", "Estudos"...). */
    public static Color title() {
        if (highContrast) return dark ? hex("#ff7ac4") : hex("#6a0049");
        return dark ? HOT : PINK;
    }

    /** Texto comum (descrições, dica do dia, feedbacks). */
    public static Color text() {
        if (highContrast) return dark ? Color.WHITE : Color.BLACK;
        return dark ? hex("#f6cfe3") : TEXT;
    }

    /** Texto das lições e dos enunciados. */
    public static Color lessonText() {
        if (highContrast) return dark ? Color.WHITE : Color.BLACK;
        return dark ? hex("#f9b9d9") : LESSON;
    }

    /** Texto rosa forte usado em cabeçalhos de cartões de vidro. */
    public static Color accentText() {
        if (highContrast) return dark ? hex("#ff7ac4") : hex("#6a0049");
        return dark ? hex("#ff6db5") : PINK;
    }

    /** Fundo dos cartões de "vidro" (branco 60% no protótipo). */
    public static Color glass() {
        if (highContrast) return dark ? Color.BLACK : Color.WHITE;
        return dark ? new Color(44, 5, 31, 150) : new Color(255, 255, 255, 153);
    }

    /** Borda dos cartões (só aparece no escuro e no alto contraste). */
    public static Color glassBorder() {
        if (highContrast) return dark ? hex("#ff7ac4") : hex("#4a0a3a");
        return dark ? new Color(255, 160, 210, 40) : null;
    }

    public static float borderWidth() {
        return highContrast ? 2.5f : 1f;
    }

    /** Botão principal (rosa). */
    public static Color primary() {
        if (highContrast) return dark ? hex("#e0007a") : hex("#a3005f");
        return PINK;
    }

    /** Botão secundário (roxo). */
    public static Color secondary() {
        if (highContrast) return dark ? hex("#5b0a44") : hex("#3d0030");
        return PURPLE;
    }

    /** Caixas escuras (arquivo selecionado, "Resultado: ...", botões desativados). */
    public static Color deep() {
        if (highContrast) return dark ? hex("#22001a") : hex("#1f0018");
        return dark ? hex("#3a072d") : DEEP;
    }

    /** Barra de texto "Verificando". */
    public static Color deepText() {
        return dark ? hex("#ffd1ea") : DEEP;
    }

    public static Color buttonBorder() {
        return highContrast ? (dark ? Color.WHITE : Color.BLACK) : null;
    }

    public static Color safe() { return highContrast ? hex("#0b7a3b") : (dark ? hex("#9fd3ad") : SAFE); }
    public static Color danger() { return highContrast ? hex("#c4170a") : (dark ? hex("#ff9a88") : DANGER); }
    public static Color warn() { return highContrast ? hex("#9a6400") : (dark ? hex("#ffd27a") : WARN); }

    /** Cor da palavra "Seguro/Perigoso" quando aparece em cima de caixa escura. */
    public static Color safeOnDark() { return highContrast ? hex("#5dff9a") : SAFE; }
    public static Color dangerOnDark() { return highContrast ? hex("#ff8a7a") : DANGER; }
    public static Color warnOnDark() { return highContrast ? hex("#ffd34d") : hex("#e8b44d"); }

    /** Cor das barras de alternativa certa/errada. */
    public static Color optionRight() { return highContrast ? hex("#0b7a3b") : SAFE; }
    public static Color optionWrong() { return highContrast ? hex("#c4170a") : DANGER; }

    /** Cor da sombra interna (o efeito "afundado" do protótipo). */
    public static double innerShadowAlpha() {
        if (highContrast) return 0;
        return dark ? 0.45 : 0.2;
    }

    /** Cor de fundo da tela (por trás da imagem de partículas). */
    public static Color screenBase() {
        if (highContrast) return dark ? Color.BLACK : Color.WHITE;
        return dark ? hex("#16040f") : hex("#fffcfc");
    }

    /** Cores das abas da barra inferior. */
    public static Color tabActive() {
        if (highContrast) return dark ? hex("#ff7ac4") : hex("#a3005f");
        return dark ? HOT : PINK;
    }

    public static Color tabInactive() {
        if (highContrast) return dark ? Color.WHITE : Color.BLACK;
        return dark ? hex("#d8a6c4") : PURPLE;
    }

    public static Color scrollThumb() {
        return dark ? alpha(hex("#f23798"), 0.6) : alpha(LESSON, 0.6);
    }

    public static Color placeholder() {
        return new Color(255, 255, 255, 153);
    }

    // ------------------------------------------------------------ fontes

    /** Fator do "Texto maior". */
    public static float scale() {
        return bigText ? 1.22f : 1f;
    }

    /** Tamanho de fonte já ajustado pelo "Texto maior". */
    public static float fs(float size) {
        return size * scale();
    }

    public static Font font(int weight, float size) {
        return Fonts.get(weight, fs(size));
    }

    /** Fonte sem o fator do texto maior (para coisas de tamanho fixo). */
    public static Font fixedFont(int weight, float size) {
        return Fonts.get(weight, size);
    }
}
