package br.com.securecheck.screens;

import br.com.securecheck.app.App;
import br.com.securecheck.data.Analysis;
import br.com.securecheck.ui.Assets;
import br.com.securecheck.ui.Modal;
import br.com.securecheck.ui.Nodes;
import br.com.securecheck.ui.RichText;
import br.com.securecheck.ui.Screen;
import br.com.securecheck.ui.Theme;

import java.awt.Color;

/** Tela Histórico: lista das verificações feitas + "Limpar histórico". */
public class HistoryScreen extends Screen {

    private final App app;

    public HistoryScreen(App app) {
        this.app = app;
        this.title = "Histórico";
        this.tab = 2;
        this.contentTopGap = 13;
        this.bg = app.store.history.isEmpty() ? Assets.Bg.GRAY : Assets.Bg.PINK;
    }

    @Override
    protected void build(Nodes.Column c) {
        if (app.store.history.isEmpty()) {
            c.add(UI.gap(Theme.bigText ? 200 : 243));
            c.add(UI.text("Nada por aqui! Seu histórico de verificações aparecerá assim que você realizar a primeira verificação.",
                    Theme.text(), 700, 18, RichText.Align.CENTER));
            return;
        }
        boolean first = true;
        for (Analysis a : app.store.history) {
            if (!first) c.add(UI.gap(16));
            first = false;
            c.add(item(a));
        }
    }

    @Override
    protected void buildFooter(Nodes.Column f) {
        boolean empty = app.store.history.isEmpty();
        Nodes.Button clear = new Nodes.Button("Limpar histórico", Nodes.Style.SECONDARY, this::askClear);
        clear.enabled = !empty;
        f.add(clear);
    }

    private Nodes.Box item(Analysis a) {
        Color tc = Theme.lessonText();
        RichText rt = new RichText(a.kind.label + ":" + UI.ellipsize(a.name, a.isText ? 26 : 30) + "\n", tc, 700, 24).align(RichText.Align.CENTER);
        Color w = a.verdict == Analysis.Verdict.SEGURO ? Theme.safe() : a.verdict == Analysis.Verdict.PERIGOSO ? Theme.danger() : Theme.warn();
        rt.add("Resultado: ", tc, 700, 24);
        rt.add(a.verdictWord(), w, 700, 24);
        Nodes.Box b = UI.glassText(rt, 81, 16, 11);
        b.onClick = () -> app.go(new ResultScreen(app, a, false, true), 1);
        return b;
    }

    private void askClear() {
        Modal m = new Modal(330);
        m.box.add(UI.text("Limpar histórico?", Theme.accentText(), 800, 24, RichText.Align.CENTER));
        m.box.add(UI.text("Todas as verificações salvas serão apagadas deste computador.", Theme.text(), 600, 16, RichText.Align.CENTER));
        m.box.add(UI.gap(4));
        m.box.add(UI.primary("Sim, limpar", () -> {
            app.store.clearHistory();
            closeModal();
            app.go(new HistoryScreen(app), 0);
        }));
        m.box.add(UI.secondary("Cancelar", this::closeModal));
        openModal(m);
    }

    @Override
    public void onBack() {
        app.home();
    }
}
