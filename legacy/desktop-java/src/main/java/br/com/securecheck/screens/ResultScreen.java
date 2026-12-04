package br.com.securecheck.screens;

import br.com.securecheck.app.App;
import br.com.securecheck.data.Analysis;
import br.com.securecheck.ui.Assets;
import br.com.securecheck.ui.Nodes;
import br.com.securecheck.ui.RichText;
import br.com.securecheck.ui.Screen;
import br.com.securecheck.ui.Theme;

import java.awt.Color;
import java.io.File;

/**
 * Resultado da verificação.
 *   verde    = Seguro
 *   vermelho = Perigoso
 *   amarelo  = Inconclusivo (a IA não teve certeza ou precisa de mais informações)
 *
 * Tem a versão "simples" e a "detalhada", igual ao protótipo.
 * Também é usada pelo Histórico (título "Histórico").
 */
public class ResultScreen extends Screen {

    private final App app;
    private final Analysis a;
    private final boolean detailed;
    private final boolean fromHistory;

    public ResultScreen(App app, Analysis a, boolean detailed, boolean fromHistory) {
        this.app = app;
        this.a = a;
        this.detailed = detailed;
        this.fromHistory = fromHistory;
        this.title = fromHistory ? "Histórico" : "SecureCheck";
        this.tab = fromHistory ? 2 : 0;
        this.centerContent = true;
        switch (a.verdict) {
            case SEGURO: bg = Assets.Bg.GREEN; break;
            case PERIGOSO: bg = Assets.Bg.RED; break;
            default: bg = Assets.Bg.YELLOW;
        }
    }

    private Target target() {
        Target t = a.isText ? Target.text(a.name) : Target.file(new File(a.name));
        return t;
    }

    @Override
    protected void build(Nodes.Column c) {
        c.add(FileSelectedScreen.targetCard(target(), null));
        c.add(UI.gap(15));

        Color word = a.verdict == Analysis.Verdict.SEGURO ? Theme.safeOnDark()
                : a.verdict == Analysis.Verdict.PERIGOSO ? Theme.dangerOnDark() : Theme.warnOnDark();
        RichText res = new RichText("Resultado: ", Color.WHITE, 700, 24).align(RichText.Align.CENTER);
        res.add(a.verdictWord(), word, 700, 24);
        c.add(UI.deepBar(res));
        c.add(UI.gap(10));

        if (!detailed) {
            RichText s = UI.center(a.simple, Theme.text(), 700, 16);
            if (a.offline) s.add("\n\nAnálise feita sem IA. Ative a IA em Ajustes para um resultado mais preciso.", Theme.alpha(Theme.text(), 0.75), 600, 12);
            c.add(UI.glassText(s, 83, 12, 20));
            if (a.verdict == Analysis.Verdict.INCERTO) {
                c.add(UI.gap(10));
                RichText q = new RichText("Preciso de mais informações\n", Theme.accentText(), 800, 18).align(RichText.Align.CENTER);
                q.add(a.question.isBlank() ? "Me conta de onde veio isso e se você estava esperando." : a.question, Theme.text(), 700, 16);
                c.add(UI.glassText(q, 60, 14, 14));
                c.add(UI.gap(10));
                c.add(UI.primary("Adicionar informações", () -> app.go(new TextInputScreen(app, a), 1)));
            }
            c.add(UI.gap(15));
            c.add(UI.primary("Resultado detalhado", () -> app.go(new ResultScreen(app, a, true, fromHistory), 1)));
        } else {
            Nodes.Column col = new Nodes.Column(8);
            col.add(UI.text(a.detailed, Theme.text(), 700, 16, RichText.Align.CENTER));
            if (!a.signals.isEmpty()) {
                col.add(UI.gap(4));
                col.add(UI.text(a.verdict == Analysis.Verdict.SEGURO ? "O que foi observado" : "Sinais encontrados", Theme.accentText(), 800, 18, RichText.Align.CENTER));
                for (String s : a.signals) col.add(bullet(s));
            }
            if (!a.tips.isEmpty()) {
                col.add(UI.gap(4));
                col.add(UI.text("O que fazer agora", Theme.accentText(), 800, 18, RichText.Align.CENTER));
                for (String s : a.tips) col.add(bullet(s));
            }
            if (!a.extraInfo.isBlank()) {
                col.add(UI.gap(4));
                col.add(UI.text("O que você contou: " + a.extraInfo, Theme.alpha(Theme.text(), 0.8), 600, 13, RichText.Align.CENTER));
            }
            col.add(UI.text("Analisado por: " + (a.offline ? "análise local (sem IA)" : a.engine) + " · "
                    + new java.text.SimpleDateFormat("dd/MM/yyyy HH:mm").format(new java.util.Date(a.date)),
                    Theme.alpha(Theme.text(), 0.6), 600, 12, RichText.Align.CENTER));
            Nodes.Box card = new Nodes.Box(Nodes.Style.GLASS, col);
            card.padX = 12;
            card.padY = 20;
            card.minH = 160;
            c.add(card);
            c.add(UI.gap(10));
            c.add(UI.primary("Resultado simples", () -> app.go(new ResultScreen(app, a, false, fromHistory), -1)));
        }
        c.add(UI.gap(11));
        c.add(UI.secondary("Voltar", this::back));
    }

    private Nodes.Text bullet(String s) {
        RichText rt = new RichText("•  ", Theme.accentText(), 800, 15);
        rt.add(s, Theme.text(), 600, 15);
        return new Nodes.Text(rt).pad(10, 0);
    }

    private void back() {
        if (fromHistory) app.go(new HistoryScreen(app), -1);
        else app.home();
    }

    @Override
    public void onBack() {
        back();
    }
}
