package br.com.securecheck.app;

import br.com.securecheck.ai.AiService;
import br.com.securecheck.data.Storage;
import br.com.securecheck.screens.FileSelectedScreen;
import br.com.securecheck.screens.HistoryScreen;
import br.com.securecheck.screens.HomeScreen;
import br.com.securecheck.screens.LessonsScreen;
import br.com.securecheck.screens.SettingsScreen;
import br.com.securecheck.screens.SplashScreen;
import br.com.securecheck.ui.Assets;
import br.com.securecheck.ui.PhoneView;
import br.com.securecheck.ui.Screen;
import br.com.securecheck.ui.Theme;

import javax.swing.JFrame;
import javax.swing.SwingUtilities;
import javax.swing.SwingWorker;
import java.awt.Dimension;
import java.awt.GraphicsEnvironment;
import java.awt.Rectangle;
import java.io.File;
import java.util.function.Consumer;
import java.util.function.Supplier;

/**
 * O "controle central" do app: guarda os dados, a IA e faz a navegação
 * entre as telas.
 */
public class App {

    public final Storage store = new Storage();
    public final AiService ai = new AiService(store);
    public final PhoneView view = new PhoneView();
    public JFrame frame;

    /** Tela de Estudos aberta por último (Lições ou Quiz), para a aba lembrar. */
    public boolean studiesOnQuiz = false;

    public void start() {
        applyTheme();
        frame = new JFrame("SecureCheck");
        frame.setDefaultCloseOperation(JFrame.EXIT_ON_CLOSE);
        frame.setIconImage(Assets.img("logo.png"));
        frame.setContentPane(view);
        Rectangle screen = GraphicsEnvironment.getLocalGraphicsEnvironment().getMaximumWindowBounds();
        int h = Math.min(Theme.H, screen.height - 40);
        int w = Math.round(h * Theme.W / (float) Theme.H);
        view.setPreferredSize(new Dimension(w, h));
        frame.pack();
        frame.setMinimumSize(new Dimension(260, 520));
        frame.setLocationRelativeTo(null);

        view.onTab = this::openTab;
        view.onFileDropped = f -> go(new FileSelectedScreen(this, f), 1);

        view.show(new SplashScreen(this), 0);
        frame.setVisible(true);
    }

    /** Copia os ajustes salvos para o tema visual. */
    public void applyTheme() {
        Theme.dark = store.dark;
        Theme.highContrast = store.highContrast;
        Theme.bigText = store.bigText;
        Theme.easy = store.easy;
    }

    /** Chamado quando algum ajuste muda: salva e redesenha tudo na hora. */
    public void settingsChanged() {
        applyTheme();
        store.saveSettings();
        view.refresh();
    }

    public void go(Screen s, int dir) {
        view.show(s, dir);
    }

    /** Clique na barra de baixo. */
    public void openTab(int tab) {
        Screen cur = view.current();
        int from = cur == null ? 0 : cur.tab;
        int dir = tab > from ? 1 : tab < from ? -1 : 0;
        switch (tab) {
            case 0: go(new HomeScreen(this), dir); break;
            case 1: go(studiesOnQuiz ? new br.com.securecheck.screens.QuizMenuScreen(this) : new LessonsScreen(this), dir); break;
            case 2: go(new HistoryScreen(this), dir); break;
            default: go(new SettingsScreen(this), dir); break;
        }
    }

    public void home() {
        go(new HomeScreen(this), -1);
    }

    /** Roda uma tarefa demorada (IA) fora da tela e depois volta com o resultado. */
    public <T> void async(Supplier<T> work, Consumer<T> done) {
        new SwingWorker<T, Void>() {
            @Override
            protected T doInBackground() {
                return work.get();
            }

            @Override
            protected void done() {
                try {
                    done.accept(get());
                } catch (Exception e) {
                    e.printStackTrace();
                    view.toast("Ops! Algo deu errado: " + e.getMessage());
                }
            }
        }.execute();
    }

    /** Abre a janela do sistema para escolher um arquivo. */
    public File chooseFile() {
        java.awt.FileDialog fd = new java.awt.FileDialog(frame, "Escolha uma foto, vídeo ou arquivo", java.awt.FileDialog.LOAD);
        fd.setVisible(true);
        if (fd.getFile() == null) return null;
        return new File(fd.getDirectory(), fd.getFile());
    }

    public void later(Runnable r) {
        SwingUtilities.invokeLater(r);
    }
}
