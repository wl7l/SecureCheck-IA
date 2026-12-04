package br.com.securecheck;

import br.com.securecheck.app.App;

import javax.swing.SwingUtilities;

/**
 * Ponto de partida do SecureCheck.
 * No IntelliJ: abra o projeto, espere o Maven carregar e clique no ▶ ao lado do main.
 */
public class Main {

    public static void main(String[] args) {
        // deixa o texto bonito (suavizado) em qualquer sistema
        System.setProperty("awt.useSystemAAFontSettings", "on");
        System.setProperty("swing.aatext", "true");
        System.setProperty("sun.java2d.opengl", System.getProperty("sun.java2d.opengl", "false"));
        SwingUtilities.invokeLater(() -> new App().start());
    }
}
