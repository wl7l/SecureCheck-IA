package br.com.securecheck.screens;

import br.com.securecheck.app.App;
import br.com.securecheck.ui.Assets;
import br.com.securecheck.ui.Nodes;
import br.com.securecheck.ui.RichText;
import br.com.securecheck.ui.Screen;
import br.com.securecheck.ui.Theme;

import java.awt.Color;
import java.io.File;

/**
 * Tela 02-Home: "Tudo pronto para começar?", os dois botões grandes
 * (arquivo e texto) e a Dica do Dia.
 */
public class HomeScreen extends Screen {

    private final App app;

    public HomeScreen(App app) {
        this.app = app;
        this.title = "SecureCheck";
        this.tab = 0;
        this.bg = Assets.Bg.PINK;
    }

    @Override
    protected void build(Nodes.Column c) {
        // posições do protótipo: texto em y=183, botões em 331 e 443, dica em 626
        c.add(UI.gap(90 - (Theme.bigText ? 30 : 0)));
        Nodes.Text intro = UI.text("Tudo pronto para começar? Envie um arquivo\nou escreva aqui para verificar.",
                Theme.text(), 700, 18, RichText.Align.CENTER);
        intro.fixedW = 384;
        c.add(intro);
        c.add(UI.gap(104 - (Theme.bigText ? 50 : 0)));

        Nodes.Box file = bigButton("Adicione foto,\nvídeo ou arquivo", "icon_file.png", 61, 71, this::pickFile);
        c.add(file);
        c.add(UI.gap(12));
        Nodes.Box text = bigButton("Escreva para\no SecureCheck", "icon_chat.png", 71, 69, () -> app.go(new TextInputScreen(app), 1));
        c.add(text);
        c.add(UI.gap(83 - (Theme.bigText ? 40 : 0)));

        RichText tip = new RichText("DICA DO DIA:", Theme.text(), 800, 16).align(RichText.Align.CENTER);
        tip.add(Tips.today(), Theme.text(), 700, 16);
        Nodes.Box tipBox = new Nodes.Box(Nodes.Style.GLASS, new Nodes.Text(tip));
        tipBox.fixedW = 388;
        tipBox.minH = 100;
        tipBox.padX = 22;
        tipBox.padY = 13;
        tipBox.innerShadow = false;
        tipBox.dropShadow = true;
        tipBox.fillSupplier = () -> Theme.highContrast ? (Theme.dark ? Color.BLACK : Color.WHITE)
                : Theme.dark ? new Color(44, 5, 31, 170) : new Color(255, 255, 255, 153);
        c.add(tipBox);
    }

    /** Botão grande do protótipo: 300x100, rosa, com ícone à esquerda. */
    private Nodes.Box bigButton(String label, String icon, float iw, float ih, Runnable r) {
        Nodes.Text t = new Nodes.Text(new RichText(label, Color.WHITE, 400, 24).shadow(false));
        Nodes.Box b = new Nodes.Box(Nodes.Style.PRIMARY, t);
        b.fixedW = 300 * (Theme.bigText ? 1.15f : 1f);
        b.minH = 100;
        b.icon(Assets.img(icon), iw, ih, 30);
        b.iconGap = Theme.bigText ? 18 : 30;
        b.padX = 3;
        b.onClick = r;
        return b;
    }

    private static boolean warned;

    @Override
    public void onShow() {
        if (!warned && !app.ai.configured()) {
            warned = true;
            app.view.toast("Dica: ative a inteligência artificial em Ajustes > Inteligência artificial.");
        }
    }

    private void pickFile() {
        File f = app.chooseFile();
        if (f != null) app.go(new FileSelectedScreen(app, f), 1);
    }
}
