package br.com.securecheck.screens;

import br.com.securecheck.app.App;
import br.com.securecheck.ui.Assets;
import br.com.securecheck.ui.Nodes;
import br.com.securecheck.ui.RichText;
import br.com.securecheck.ui.Screen;
import br.com.securecheck.ui.Theme;

import java.awt.Color;
import java.io.File;

/** Tela "Arquivo selecionado" com Iniciar verificação / Cancelar. */
public class FileSelectedScreen extends Screen {

    private final App app;
    private final File file;

    public FileSelectedScreen(App app, File file) {
        this.app = app;
        this.file = file;
        this.tab = 0;
        this.bg = Assets.Bg.PINK;
    }

    @Override
    protected void build(Nodes.Column c) {
        c.add(UI.gap(Theme.bigText ? 170 : 238));
        c.add(targetCard(Target.file(file), "Arquivo selecionado:\n"));
        c.add(UI.gap(11));
        c.add(UI.primary("Iniciar verificação", () -> app.go(new VerifyingScreen(app, Target.file(file)), 0)));
        c.add(UI.gap(11));
        c.add(UI.secondary("Cancelar", app::home));
    }

    /** Cartão escuro com o ícone do arquivo/mensagem e o nome (usado em várias telas). */
    static Nodes.Box targetCard(Target t, String prefix) {
        String name = t.label();
        float iconX = t.isText() ? 14 : 30, gap = t.isText() ? 10 : 29;
        float avail = 364 - iconX - t.iconW() * Theme.scale() - gap - 8;
        // diminui a fonte até a maior palavra caber (nomes de arquivo e links são compridos)
        float size = t.isText() ? 23 : 24;
        java.awt.font.FontRenderContext frc = new java.awt.font.FontRenderContext(null, true, true);
        String longest = "";
        for (String w : name.split("\\s+")) if (w.length() > longest.length()) longest = w;
        while (size > 14 && Theme.font(400, size).getStringBounds(longest, frc).getWidth() > avail) size -= 1;
        RichText rt = new RichText(prefix == null ? "" : prefix, Color.WHITE, 400, Math.min(24, size + 2)).shadow(false);
        rt.add(name, Color.WHITE, 400, size);
        Nodes.Box b = new Nodes.Box(Nodes.Style.DEEP, new Nodes.Text(rt));
        b.minH = 100;
        b.icon(t.icon(), t.iconW(), t.iconH(), iconX);
        b.iconGap = gap;
        b.padX = 8;
        return b;
    }

    @Override
    public void onBack() {
        app.home();
    }
}
