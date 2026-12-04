package br.com.securecheck.ui;

import java.awt.Color;
import java.awt.Font;
import java.awt.Graphics2D;
import java.awt.Shape;
import java.awt.font.FontRenderContext;
import java.awt.font.TextLayout;
import java.awt.geom.AffineTransform;
import java.util.ArrayList;
import java.util.List;

/**
 * Texto com quebra de linha automática, alinhamento (esquerda, centro,
 * justificado) e trechos com cores diferentes — por exemplo
 * "Resultado: " em branco e "Seguro" em verde, igual ao protótipo.
 */
public class RichText {

    public enum Align { LEFT, CENTER, JUSTIFY, RIGHT }

    /** Um pedaço de texto com o mesmo estilo. */
    public static class Span {
        public final String text;
        public final Color color;
        public final int weight;
        public final float size;

        public Span(String text, Color color, int weight, float size) {
            this.text = text;
            this.color = color;
            this.weight = weight;
            this.size = size;
        }
    }

    private static final FontRenderContext FRC = new FontRenderContext(new AffineTransform(), true, true);

    private final List<Span> spans = new ArrayList<>();
    public Align align = Align.LEFT;
    public boolean innerShadow = true;
    public float lineHeight = 1.2f;
    /** Se verdadeiro, os tamanhos NÃO são aumentados pelo "Texto maior". */
    public boolean fixedSize = false;

    // resultado do layout
    private final List<Line> lines = new ArrayList<>();
    private float layoutWidth = -1;
    private float height;

    private static class Word {
        String text;
        Font font;
        Color color;
        float width;
        float spaceAfter;
        boolean newLineAfter;
        float ascent, descent;
    }

    private static class Line {
        List<Word> words = new ArrayList<>();
        float width;
        float ascent, descent;
        boolean lastOfParagraph;
        float y;
    }

    public RichText() { }

    public RichText(String text, Color color, int weight, float size) {
        add(text, color, weight, size);
    }

    public RichText add(String text, Color color, int weight, float size) {
        spans.add(new Span(text == null ? "" : text, color, weight, size));
        layoutWidth = -1;
        return this;
    }

    public RichText align(Align a) {
        this.align = a;
        return this;
    }

    public RichText shadow(boolean on) {
        this.innerShadow = on;
        return this;
    }

    public RichText fixed() {
        this.fixedSize = true;
        layoutWidth = -1;
        return this;
    }

    public boolean isEmpty() {
        for (Span s : spans) if (!s.text.isEmpty()) return false;
        return true;
    }

    public String plain() {
        StringBuilder b = new StringBuilder();
        for (Span s : spans) b.append(s.text);
        return b.toString();
    }

    private Font fontOf(Span s) {
        return fixedSize ? Theme.fixedFont(s.weight, s.size) : Theme.font(s.weight, s.size);
    }

    /** Quebra o texto nas linhas para a largura dada e devolve a altura total. */
    public float layout(float width) {
        String sig = Theme.bigText + "";
        if (Math.abs(width - layoutWidth) < 0.01 && sig.equals(lastSig)) return height;
        lastSig = sig;
        layoutWidth = width;
        lines.clear();

        // 1) separa em palavras
        List<Word> words = new ArrayList<>();
        for (Span sp : spans) {
            Font f = fontOf(sp);
            float space = (float) f.getStringBounds(" ", FRC).getWidth();
            StringBuilder cur = new StringBuilder();
            String t = sp.text;
            for (int i = 0; i <= t.length(); i++) {
                char c = i < t.length() ? t.charAt(i) : '\0';
                if (i == t.length() || c == ' ' || c == '\n') {
                    if (cur.length() > 0 || c == '\n') {
                        Word w = new Word();
                        w.text = cur.toString();
                        w.font = f;
                        w.color = sp.color;
                        w.width = w.text.isEmpty() ? 0 : (float) f.getStringBounds(w.text, FRC).getWidth();
                        w.spaceAfter = c == ' ' ? space : 0;
                        w.newLineAfter = c == '\n';
                        java.awt.font.LineMetrics lm = f.getLineMetrics("Ág", FRC);
                        w.ascent = lm.getAscent();
                        w.descent = lm.getDescent();
                        words.add(w);
                        cur.setLength(0);
                    } else if (c == ' ' && !words.isEmpty()) {
                        Word last = words.get(words.size() - 1);
                        last.spaceAfter += space;
                    }
                } else {
                    cur.append(c);
                }
            }
            // se o span acabou sem espaço, a próxima palavra "cola" nesta (ex.: "Resultado: " + "Seguro")
        }

        // 2) monta as linhas
        Line line = new Line();
        float x = 0;
        for (int i = 0; i < words.size(); i++) {
            Word w = words.get(i);
            // palavra maior que a linha inteira: quebra em pedaços
            if (w.width > width && !w.text.isEmpty()) {
                List<Word> parts = splitLong(w, width);
                words.remove(i);
                words.addAll(i, parts);
                w = words.get(i);
            }
            if (x > 0 && x + w.width > width + 0.5f) {
                finishLine(line, false);
                line = new Line();
                x = 0;
            }
            line.words.add(w);
            x += w.width + w.spaceAfter;
            line.ascent = Math.max(line.ascent, w.ascent);
            line.descent = Math.max(line.descent, w.descent);
            if (w.newLineAfter) {
                finishLine(line, true);
                line = new Line();
                x = 0;
            }
        }
        if (!line.words.isEmpty() || lines.isEmpty()) {
            if (line.words.isEmpty()) {
                Font f = spans.isEmpty() ? Theme.font(700, 16) : fontOf(spans.get(0));
                java.awt.font.LineMetrics lm = f.getLineMetrics("Ág", FRC);
                line.ascent = lm.getAscent();
                line.descent = lm.getDescent();
            }
            finishLine(line, true);
        }

        // 3) posições verticais
        float y = 0;
        for (Line l : lines) {
            if (l.ascent == 0) {
                Font f = spans.isEmpty() ? Theme.font(700, 16) : fontOf(spans.get(0));
                java.awt.font.LineMetrics lm = f.getLineMetrics("Ág", FRC);
                l.ascent = lm.getAscent();
                l.descent = lm.getDescent();
            }
            float fontPx = (l.ascent + l.descent);
            float lh = fontPx * lineHeight / 1.21f; // a Inter Tight tem ascent+descent ≈ 1.21 × tamanho
            float extra = (lh - fontPx) / 2;
            l.y = y + extra + l.ascent;
            y += lh;
        }
        height = y;
        return height;
    }

    private String lastSig = "";

    private List<Word> splitLong(Word w, float width) {
        List<Word> out = new ArrayList<>();
        String t = w.text;
        int start = 0;
        while (start < t.length()) {
            int end = start + 1;
            while (end < t.length() && w.font.getStringBounds(t.substring(start, end + 1), FRC).getWidth() <= width) end++;
            Word p = new Word();
            p.text = t.substring(start, end);
            p.font = w.font;
            p.color = w.color;
            p.width = (float) w.font.getStringBounds(p.text, FRC).getWidth();
            p.ascent = w.ascent;
            p.descent = w.descent;
            out.add(p);
            start = end;
        }
        Word last = out.get(out.size() - 1);
        last.spaceAfter = w.spaceAfter;
        last.newLineAfter = w.newLineAfter;
        return out;
    }

    private void finishLine(Line l, boolean lastOfParagraph) {
        l.lastOfParagraph = lastOfParagraph;
        float x = 0;
        for (int i = 0; i < l.words.size(); i++) {
            Word w = l.words.get(i);
            x += w.width;
            if (i < l.words.size() - 1) x += w.spaceAfter;
        }
        l.width = x;
        lines.add(l);
    }

    public float height() {
        return height;
    }

    public int lineCount() {
        return lines.size();
    }

    /** Largura da maior linha (útil para centralizar blocos). */
    public float maxLineWidth() {
        float m = 0;
        for (Line l : lines) m = Math.max(m, l.width);
        return m;
    }

    public void paint(Graphics2D g, float x, float y, float width) {
        layout(width);
        for (Line l : lines) {
            float lx = x;
            float gap = 0;
            int nWords = l.words.size();
            if (align == Align.CENTER) lx = x + (width - l.width) / 2;
            else if (align == Align.RIGHT) lx = x + width - l.width;
            else if (align == Align.JUSTIFY && !l.lastOfParagraph && nWords > 1) {
                gap = (width - l.width) / (nWords - 1);
            }
            float cx = lx;
            for (int i = 0; i < nWords; i++) {
                Word w = l.words.get(i);
                if (!w.text.isEmpty()) drawWord(g, w, cx, y + l.y);
                cx += w.width + (i < nWords - 1 ? w.spaceAfter + gap : 0);
            }
        }
    }

    private void drawWord(Graphics2D g, Word w, float x, float baseline) {
        g.setFont(w.font);
        g.setColor(w.color);
        if (innerShadow && Theme.innerShadowAlpha() > 0) {
            TextLayout tl = new TextLayout(w.text, w.font, g.getFontRenderContext());
            Shape s = tl.getOutline(AffineTransform.getTranslateInstance(x, baseline));
            g.fill(s);
            Fx.innerShadow(g, s, "t:" + w.text + ":" + w.font.getSize2D() + ":" + w.font.getFontName() + ":" + fracKey(x, baseline),
                    Theme.innerShadowAlpha());
        } else {
            g.drawString(w.text, x, baseline);
        }
    }

    /** Parte fracionária da posição (as sombras em cache dependem dela). */
    private static String fracKey(float x, float y) {
        return Math.round((x - Math.floor(x)) * 4) + "," + Math.round((y - Math.floor(y)) * 4);
    }
}
