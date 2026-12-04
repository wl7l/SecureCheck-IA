package br.com.securecheck.screens;

import br.com.securecheck.ui.Nodes;
import br.com.securecheck.ui.RichText;
import br.com.securecheck.ui.Theme;

import java.awt.Color;

/** Atalhos para criar os elementos que se repetem nas telas. */
final class UI {

    private UI() { }

    static Nodes.Spacer gap(float h) {
        return new Nodes.Spacer(h);
    }

    static Nodes.Text text(String t, Color c, int weight, float size, RichText.Align a) {
        return new Nodes.Text(new RichText(t, c, weight, size).align(a));
    }

    /** Botão rosa (principal), 364x51 como no protótipo. */
    static Nodes.Button primary(String t, Runnable r) {
        return new Nodes.Button(t, Nodes.Style.PRIMARY, r);
    }

    /** Botão roxo (Voltar, Cancelar...). */
    static Nodes.Button secondary(String t, Runnable r) {
        return new Nodes.Button(t, Nodes.Style.SECONDARY, r);
    }

    /** Cartão de vidro com um texto dentro. */
    static Nodes.Box glassText(RichText rt, float minH, float padX, float padY) {
        Nodes.Box b = new Nodes.Box(Nodes.Style.GLASS, new Nodes.Text(rt));
        b.minH = minH;
        b.padX = padX;
        b.padY = padY;
        return b;
    }

    /** Barra escura com texto branco (ex.: "Resultado: Seguro"). */
    static Nodes.Box deepBar(RichText rt) {
        Nodes.Box b = new Nodes.Box(Nodes.Style.DEEP, new Nodes.Text(rt));
        b.minH = 51;
        b.padY = 9;
        return b;
    }

    static RichText center(String t, Color c, int weight, float size) {
        return new RichText(t, c, weight, size).align(RichText.Align.CENTER);
    }

    static String ellipsize(String s, int max) {
        s = s.replace('\n', ' ').replaceAll("\\s+", " ").trim();
        return s.length() <= max ? s : s.substring(0, max - 1).trim() + "…";
    }

    static Color bodyText() {
        return Theme.text();
    }
}
