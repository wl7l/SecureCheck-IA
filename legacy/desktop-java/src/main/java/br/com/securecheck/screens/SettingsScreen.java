package br.com.securecheck.screens;

import br.com.securecheck.app.App;
import br.com.securecheck.ui.Assets;
import br.com.securecheck.ui.Nodes;
import br.com.securecheck.ui.RichText;
import br.com.securecheck.ui.Screen;
import br.com.securecheck.ui.Theme;

import java.util.function.Consumer;

/**
 * Tela Ajustes: Modo escuro, Modo Fácil, Texto maior e Modo de alto contraste.
 * Cada chave muda o app inteiro na hora (com uma animação de "revelação").
 */
public class SettingsScreen extends Screen {

    private final App app;
    private final Nodes.ToggleRow dark, easy, big, contrast;

    public SettingsScreen(App app) {
        this.app = app;
        this.title = "Ajustes";
        this.tab = 3;
        this.contentTopGap = 0;
        this.bg = Assets.Bg.PINK;
        dark = new Nodes.ToggleRow("Modo escuro", 24, app.store.dark, v -> change(v, x -> app.store.dark = x, 0));
        easy = new Nodes.ToggleRow("Modo Fácil", 24, app.store.easy, v -> change(v, x -> app.store.easy = x, 1));
        big = new Nodes.ToggleRow("Texto maior", 24, app.store.bigText, v -> change(v, x -> app.store.bigText = x, 2));
        contrast = new Nodes.ToggleRow("Modo de alto contraste", 18, app.store.highContrast, v -> change(v, x -> app.store.highContrast = x, 3));
    }

    @Override
    protected void build(Nodes.Column c) {
        c.add(UI.gap(Theme.bigText ? 120 : 197));
        Nodes.ToggleRow[] rows = {dark, easy, big, contrast};
        for (int i = 0; i < rows.length; i++) {
            rows[i].restyle();
            if (i > 0) c.add(UI.gap(30));
            c.add(rows[i]);
        }
        c.add(UI.gap(30));
        String status = app.ai.configured() ? "Conectada (" + app.ai.engineName() + ")" : "Não configurada";
        RichText rt = new RichText("Inteligência artificial\n", Theme.accentText(), 700, 22).align(RichText.Align.CENTER);
        rt.add(status, app.ai.configured() ? Theme.safe() : Theme.warn(), 700, 16);
        Nodes.Box ai = UI.glassText(rt, 70, 16, 10);
        ai.onClick = () -> app.go(new AiSettingsScreen(app), 1);
        c.add(ai);
        c.add(UI.gap(14));
        c.add(UI.text(explain(), Theme.alpha(Theme.text(), 0.85), 600, 14, RichText.Align.CENTER));
    }

    private String explain() {
        StringBuilder b = new StringBuilder();
        if (app.store.easy) b.append("Modo Fácil ligado: lições, quizzes e resultados em linguagem bem simples. ");
        if (app.store.dark) b.append("Modo escuro ligado. ");
        if (app.store.bigText) b.append("Texto maior ligado. ");
        if (app.store.highContrast) b.append("Alto contraste ligado. ");
        if (b.length() == 0) b.append("Toque nas chaves para mudar o app na hora.");
        return b.toString().trim();
    }

    private void change(boolean value, Consumer<Boolean> setter, int row) {
        Nodes.ToggleRow r = row == 0 ? dark : row == 1 ? easy : row == 2 ? big : contrast;
        float cx = r.x + r.w - 50;
        float cy = r.y - (body == null ? 0 : body.offset) + r.h / 2;
        // a animação de revelação só para mudanças visuais
        if (row != 1) app.view.beginReveal(cx, cy);
        setter.accept(value);
        app.settingsChanged();
        if (row == 1) app.view.toast(value ? "Modo Fácil ligado: tudo explicado de um jeito bem simples!" : "Modo Fácil desligado.");
    }

    @Override
    public void onBack() {
        app.home();
    }
}
