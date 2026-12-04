package br.com.securecheck.screens;

import br.com.securecheck.app.App;
import br.com.securecheck.data.Analysis;
import br.com.securecheck.ui.Assets;
import br.com.securecheck.ui.Nodes;
import br.com.securecheck.ui.RichText;
import br.com.securecheck.ui.Screen;
import br.com.securecheck.ui.Theme;

import javax.swing.JTextArea;
import javax.swing.KeyStroke;
import java.awt.Color;
import java.awt.event.InputEvent;
import java.awt.event.KeyEvent;

/**
 * Tela "Escreva para o SecureCheck": a pessoa cola uma mensagem, um link
 * ou conta o que aconteceu. O botão "Iniciar verificação" aparece quando
 * há texto (igual ao protótipo).
 *
 * Também é usada para "Adicionar informações" quando o resultado é amarelo.
 */
public class TextInputScreen extends Screen {

    private final App app;
    private final JTextArea area = new JTextArea();
    private Nodes.Button start;
    private final Analysis followUp; // != null quando é para completar uma análise incerta

    public TextInputScreen(App app) {
        this(app, null);
    }

    public TextInputScreen(App app, Analysis followUp) {
        this.app = app;
        this.followUp = followUp;
        this.tab = 0;
        this.bg = Assets.Bg.PINK;
        area.getInputMap().put(KeyStroke.getKeyStroke(KeyEvent.VK_ENTER, InputEvent.CTRL_DOWN_MASK), "verificar");
        area.getActionMap().put("verificar", new javax.swing.AbstractAction() {
            @Override
            public void actionPerformed(java.awt.event.ActionEvent e) {
                go();
            }
        });
    }

    @Override
    protected void build(Nodes.Column c) {
        c.add(UI.gap(Theme.bigText ? 170 : 238));
        String head = followUp == null ? "Escreva para o SecureCheck" : "Conte mais para o SecureCheck";
        c.add(UI.deepBar(UI.center(head, Color.WHITE, 700, 24).shadow(false)));
        c.add(UI.gap(11));
        String ph = followUp == null
                ? "Pode colar uma mensagem suspeita, um link ou apenas me contar o que aconteceu..."
                : (followUp.question.isBlank() ? "Quem mandou? Você estava esperando isso? Conte o que souber..." : followUp.question);
        Nodes.Input in = new Nodes.Input(area, ph, 100);
        in.dropShadow = !area.getText().isEmpty();
        c.add(in);
        c.add(UI.gap(11));
        start = UI.primary(followUp == null ? "Iniciar verificação" : "Reanalisar", this::go);
        start.visible = !area.getText().isBlank();
        c.add(start);
        c.add(UI.gap(11));
        c.add(UI.secondary("Cancelar", this::cancel));
        if (followUp == null) {
            c.add(UI.gap(14));
            Nodes.Text hint = UI.text("Dica: Ctrl+V cola o texto e Ctrl+Enter inicia a verificação.",
                    Theme.alpha(Theme.text(), 0.75), 600, 13, RichText.Align.CENTER);
            c.add(hint);
        }
    }

    @Override
    public void onShow() {
        app.later(area::requestFocusInWindow);
    }

    @Override
    public void rebuildOnInput() {
        boolean has = !area.getText().isBlank();
        if (start != null && start.visible != has) {
            start.visible = has;
            for (Nodes.Input in : inputs) in.dropShadow = has;
            relayout();
            view.syncInputs();
        }
    }

    private void go() {
        String t = area.getText().trim();
        if (t.isEmpty()) return;
        if (followUp == null) {
            app.go(new VerifyingScreen(app, Target.text(t)), 0);
        } else {
            Target target = followUp.isText ? Target.text(followUp.name) : Target.file(new java.io.File(followUp.path));
            target.extraInfo = (followUp.extraInfo.isBlank() ? "" : followUp.extraInfo + " | ") + t;
            target.replaceId = followUp.id;
            app.go(new VerifyingScreen(app, target), 0);
        }
    }

    private void cancel() {
        if (followUp != null) app.go(new ResultScreen(app, followUp, false, false), -1);
        else app.home();
    }

    @Override
    public void onBack() {
        cancel();
    }
}
