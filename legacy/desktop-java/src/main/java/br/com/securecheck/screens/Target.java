package br.com.securecheck.screens;

import br.com.securecheck.ui.Assets;

import java.awt.image.BufferedImage;
import java.io.File;

/** O que vai ser verificado: um arquivo OU um texto (mais informações extras opcionais). */
public class Target {

    public final File file;
    public final String text;
    public String extraInfo = "";
    /** id da análise anterior (quando a pessoa adiciona mais informações). */
    public String replaceId;

    private Target(File file, String text) {
        this.file = file;
        this.text = text;
    }

    public static Target file(File f) {
        return new Target(f, null);
    }

    public static Target text(String t) {
        return new Target(null, t);
    }

    public boolean isText() {
        return text != null;
    }

    public String label() {
        return isText() ? "\"" + UI.ellipsize(text, 60) + "\"" : file.getName();
    }

    public BufferedImage icon() {
        return Assets.img(isText() ? "icon_chat.png" : "icon_file.png");
    }

    public float iconW() {
        return isText() ? 71 : 61;
    }

    public float iconH() {
        return isText() ? 69 : 71;
    }
}
