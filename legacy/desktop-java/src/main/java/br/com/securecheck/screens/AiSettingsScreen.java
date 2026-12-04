package br.com.securecheck.screens;

import br.com.securecheck.app.App;
import br.com.securecheck.ui.Assets;
import br.com.securecheck.ui.Nodes;
import br.com.securecheck.ui.RichText;
import br.com.securecheck.ui.Screen;
import br.com.securecheck.ui.Theme;

import javax.swing.JPasswordField;
import java.awt.Color;

/**
 * Configuração da inteligência artificial (não aparece no protótipo,
 * mas segue o mesmo visual). Aqui a pessoa escolhe Gemini ou Claude e
 * cola a chave. O Gemini tem plano gratuito.
 */
public class AiSettingsScreen extends Screen {

    private final App app;
    private final JPasswordField key = new JPasswordField();
    private String provider;
    private String status = "";
    private Color statusColor;
    private boolean testing;

    public AiSettingsScreen(App app) {
        this.app = app;
        this.title = "Ajustes";
        this.tab = 3;
        this.contentTopGap = 13;
        this.bg = Assets.Bg.PINK;
        this.provider = app.store.provider;
        key.setText("claude".equals(provider) ? app.store.claudeKey : app.store.geminiKey);
        key.setEchoChar('•');
    }

    @Override
    protected void build(Nodes.Column c) {
        c.add(UI.glassText(UI.center("Inteligência artificial", Theme.accentText(), 700, 24), 51, 12, 8));
        c.add(UI.gap(14));
        Nodes.Row row = new Nodes.Row(10);
        Nodes.Button gem = new Nodes.Button("Gemini", "gemini".equals(provider) ? Nodes.Style.PRIMARY : Nodes.Style.SECONDARY, () -> pick("gemini"));
        Nodes.Button cla = new Nodes.Button("Claude", "claude".equals(provider) ? Nodes.Style.PRIMARY : Nodes.Style.SECONDARY, () -> pick("claude"));
        row.add(gem);
        row.add(cla);
        c.add(row);
        c.add(UI.gap(14));
        String help = "gemini".equals(provider)
                ? "Gemini (Google) tem plano GRÁTIS e analisa fotos, prints, vídeos, áudios e PDFs.\n1. Acesse aistudio.google.com/apikey\n2. Entre com sua conta Google\n3. Clique em \"Create API key\" e cole a chave abaixo."
                : "Claude (Anthropic) analisa fotos, prints e PDFs (vídeo e áudio não).\n1. Acesse console.anthropic.com\n2. Crie uma chave em \"API Keys\"\n3. Cole a chave abaixo.";
        c.add(UI.glassText(new RichText(help, Theme.text(), 600, 15).align(RichText.Align.LEFT), 60, 16, 14));
        c.add(UI.gap(14));
        Nodes.Input in = new Nodes.Input(key, "Cole aqui a sua chave da API...", 54);
        c.add(in);
        c.add(UI.gap(12));
        if ("gemini".equals(provider)) {
            c.add(UI.text("Velocidade da IA", Theme.accentText(), 800, 16, RichText.Align.CENTER));
            c.add(UI.gap(6));
            Nodes.Row sp = new Nodes.Row(10);
            Nodes.Button fast = new Nodes.Button("Rápida", app.store.fastAi ? Nodes.Style.PRIMARY : Nodes.Style.SECONDARY, 20, () -> speed(true));
            Nodes.Button careful = new Nodes.Button("Caprichada", app.store.fastAi ? Nodes.Style.SECONDARY : Nodes.Style.PRIMARY, 20, () -> speed(false));
            fast.minH = 44;
            careful.minH = 44;
            sp.add(fast);
            sp.add(careful);
            c.add(sp);
            c.add(UI.gap(4));
            c.add(UI.text(app.store.fastAi ? "Rápida: respostas em poucos segundos (recomendado)." : "Caprichada: analisa com mais calma, mas demora mais.",
                    Theme.alpha(Theme.text(), 0.8), 600, 13, RichText.Align.CENTER));
            c.add(UI.gap(12));
        }
        Nodes.Button test = UI.primary(testing ? "Testando..." : "Salvar e testar", this::saveAndTest);
        test.enabled = !testing;
        testBtn = test;
        c.add(test);
        if (!status.isEmpty()) {
            c.add(UI.gap(12));
            c.add(UI.glassText(UI.center(status, statusColor, 700, 16), 51, 14, 12));
        }
        c.add(UI.gap(11));
        c.add(UI.secondary("Voltar", () -> app.go(new SettingsScreen(app), -1)));
        c.add(UI.gap(14));
        c.add(UI.text("Dica para o grupo: também dá para colocar a chave no arquivo securecheck.properties, na pasta do projeto (veja o LEIA-ME).",
                Theme.alpha(Theme.text(), 0.75), 600, 13, RichText.Align.CENTER));
    }

    private void pick(String p) {
        storeKey();
        provider = p;
        key.setText("claude".equals(p) ? app.store.claudeKey : app.store.geminiKey);
        status = "";
        rebuild();
        view.syncInputs();
    }

    private void speed(boolean fast) {
        app.store.fastAi = fast;
        app.store.saveSettings();
        rebuild();
    }

    private void storeKey() {
        String k = new String(key.getPassword()).trim();
        if ("claude".equals(provider)) app.store.claudeKey = k;
        else app.store.geminiKey = k;
    }

    private void saveAndTest() {
        storeKey();
        app.store.provider = provider;
        app.store.saveSettings();
        if (new String(key.getPassword()).trim().isEmpty()) {
            status = "Cole a chave da API antes de testar.";
            statusColor = Theme.danger();
            rebuild();
            return;
        }
        testing = true;
        status = "";
        rebuild();
        app.async(() -> {
            try {
                return "ok:" + app.ai.test();
            } catch (Exception e) {
                return "erro:" + e.getMessage();
            }
        }, r -> {
            testing = false;
            if (r.startsWith("ok:")) {
                status = "Tudo certo! IA conectada (" + app.ai.engineName() + "). Ela respondeu: " + r.substring(3);
                statusColor = Theme.safe();
            } else {
                status = r.substring(5);
                statusColor = Theme.danger();
            }
            rebuild();
            view.syncInputs();
        });
    }

    private float t;

    @Override
    public boolean animating() {
        return testing;
    }

    @Override
    public boolean tick(float dt) {
        t += dt;
        if (testing && testBtn != null) {
            String label = "Testando" + ".".repeat(((int) (t * 3)) % 4);
            if (!label.equals(testBtn.label.rt.plain())) {
                testBtn.label.rt = new br.com.securecheck.ui.RichText(label, Color.WHITE, 700, 24).align(br.com.securecheck.ui.RichText.Align.CENTER).shadow(false);
            }
        }
        return super.tick(dt);
    }

    private Nodes.Button testBtn;

    @Override
    public void onBack() {
        app.go(new SettingsScreen(app), -1);
    }
}
