package br.com.securecheck.data;

import java.io.IOException;
import java.io.Reader;
import java.io.Writer;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Properties;
import java.util.Set;

/**
 * Salva tudo do app no computador, na pasta "~/.securecheck":
 *   - ajustes.properties  (modo escuro, chave da IA...)
 *   - historico.json      (verificações feitas)
 *   - quizzes.json        (quizzes feitos)
 *
 * Também lê o arquivo "securecheck.properties" na pasta do projeto, se existir.
 * Assim o grupo pode colocar a chave da IA ali e todo mundo usa a mesma.
 */
public class Storage {

    public final Path dir;

    // ------------------------------------------------------------ ajustes
    public boolean dark, highContrast, bigText, easy;
    public String provider = "gemini";
    public String geminiKey = "";
    public String claudeKey = "";
    public String geminiModel = "gemini-flash-latest";
    public String claudeModel = "claude-haiku-5-5";
    /** IA no modo rápido (Gemini Flash-Lite). */
    public boolean fastAi = true;
    public Set<String> readLessons = new HashSet<>();
    /** Enunciados recentes (para a IA não repetir perguntas). */
    public List<String> recentStems = new ArrayList<>();

    public final List<Analysis> history = new ArrayList<>();
    public final List<QuizRecord> quizzes = new ArrayList<>();

    public Storage() {
        String custom = System.getProperty("securecheck.home");
        dir = custom != null ? Paths.get(custom) : Paths.get(System.getProperty("user.home"), ".securecheck");
        try { Files.createDirectories(dir); } catch (IOException ignored) { }
        loadSettings();
        loadHistory();
        loadQuizzes();
    }

    // ================================================================= ajustes

    private void loadSettings() {
        Properties p = new Properties();
        // 1) arquivo do projeto (opcional, para o grupo compartilhar a chave)
        for (Path f : new Path[]{Paths.get("securecheck.properties"), Paths.get("..", "securecheck.properties")}) {
            if (Files.exists(f)) {
                try (Reader r = Files.newBufferedReader(f, StandardCharsets.UTF_8)) { p.load(r); } catch (IOException ignored) { }
                break;
            }
        }
        // 2) ajustes salvos pelo app
        Path f = dir.resolve("ajustes.properties");
        if (Files.exists(f)) {
            Properties mine = new Properties();
            try (Reader r = Files.newBufferedReader(f, StandardCharsets.UTF_8)) { mine.load(r); } catch (IOException ignored) { }
            for (String k : mine.stringPropertyNames()) {
                String v = mine.getProperty(k);
                // chave vazia salva no app não apaga a chave do arquivo do projeto
                if ((k.endsWith("Key") || k.endsWith("_KEY")) && v.isBlank() && p.containsKey(k)) continue;
                p.setProperty(k, v);
            }
        }
        dark = Boolean.parseBoolean(p.getProperty("modoEscuro", "false"));
        highContrast = Boolean.parseBoolean(p.getProperty("altoContraste", "false"));
        bigText = Boolean.parseBoolean(p.getProperty("textoMaior", "false"));
        easy = Boolean.parseBoolean(p.getProperty("modoFacil", "false"));
        provider = p.getProperty("ia", provider);
        geminiKey = p.getProperty("geminiKey", p.getProperty("GEMINI_API_KEY", ""));
        claudeKey = p.getProperty("claudeKey", p.getProperty("ANTHROPIC_API_KEY", ""));
        geminiModel = p.getProperty("geminiModel", geminiModel);
        fastAi = Boolean.parseBoolean(p.getProperty("iaRapida", "true"));
        claudeModel = p.getProperty("claudeModel", claudeModel);
        String read = p.getProperty("licoesLidas", "");
        for (String s : read.split(",")) if (!s.isBlank()) readLessons.add(s.trim());
        if (geminiKey.contains("COLE_")) geminiKey = "";
        if (claudeKey.contains("COLE_")) claudeKey = "";
        // 3) variáveis de ambiente também valem
        if (geminiKey.isBlank() && System.getenv("GEMINI_API_KEY") != null) geminiKey = System.getenv("GEMINI_API_KEY");
        if (claudeKey.isBlank() && System.getenv("ANTHROPIC_API_KEY") != null) claudeKey = System.getenv("ANTHROPIC_API_KEY");
        if (geminiKey.isBlank() && !claudeKey.isBlank() && !p.containsKey("ia")) provider = "claude";

        Path rs = dir.resolve("perguntas_recentes.json");
        if (Files.exists(rs)) {
            try {
                for (Object o : Json.asList(Json.parse(Files.readString(rs, StandardCharsets.UTF_8)))) recentStems.add(o.toString());
            } catch (Exception ignored) { }
        }
    }

    public void saveSettings() {
        Properties p = new Properties();
        p.setProperty("modoEscuro", Boolean.toString(dark));
        p.setProperty("altoContraste", Boolean.toString(highContrast));
        p.setProperty("textoMaior", Boolean.toString(bigText));
        p.setProperty("modoFacil", Boolean.toString(easy));
        p.setProperty("ia", provider);
        p.setProperty("geminiKey", geminiKey == null ? "" : geminiKey);
        p.setProperty("claudeKey", claudeKey == null ? "" : claudeKey);
        p.setProperty("geminiModel", geminiModel);
        p.setProperty("iaRapida", Boolean.toString(fastAi));
        p.setProperty("claudeModel", claudeModel);
        p.setProperty("licoesLidas", String.join(",", readLessons));
        try (Writer w = Files.newBufferedWriter(dir.resolve("ajustes.properties"), StandardCharsets.UTF_8)) {
            p.store(w, "Ajustes do SecureCheck");
        } catch (IOException ignored) { }
    }

    public void rememberStems(List<String> stems) {
        recentStems.addAll(0, stems);
        while (recentStems.size() > 60) recentStems.remove(recentStems.size() - 1);
        writeJson("perguntas_recentes.json", new ArrayList<Object>(recentStems));
    }

    // ================================================================= histórico

    private void loadHistory() {
        Object o = readJson("historico.json");
        for (Object x : Json.asList(o)) {
            try { history.add(Analysis.fromJson(Json.asMap(x))); } catch (Exception ignored) { }
        }
    }

    public void addAnalysis(Analysis a) {
        history.removeIf(x -> x.id.equals(a.id));
        history.add(0, a);
        while (history.size() > 200) history.remove(history.size() - 1);
        saveHistory();
    }

    public void clearHistory() {
        history.clear();
        saveHistory();
    }

    private void saveHistory() {
        List<Object> l = new ArrayList<>();
        for (Analysis a : history) l.add(a.toJson());
        writeJson("historico.json", l);
    }

    // ================================================================= quizzes

    private void loadQuizzes() {
        Object o = readJson("quizzes.json");
        for (Object x : Json.asList(o)) {
            try { quizzes.add(QuizRecord.fromJson(Json.asMap(x))); } catch (Exception ignored) { }
        }
    }

    public void addQuiz(QuizRecord r) {
        quizzes.remove(r);
        quizzes.add(0, r);
        while (quizzes.size() > 50) quizzes.remove(quizzes.size() - 1);
        saveQuizzes();
    }

    public void saveQuizzes() {
        List<Object> l = new ArrayList<>();
        for (QuizRecord r : quizzes) l.add(r.toJson());
        writeJson("quizzes.json", l);
    }

    // ================================================================= arquivos

    private Object readJson(String name) {
        Path f = dir.resolve(name);
        if (!Files.exists(f)) return null;
        try {
            return Json.parse(Files.readString(f, StandardCharsets.UTF_8));
        } catch (Exception e) {
            return null;
        }
    }

    private void writeJson(String name, Object data) {
        try {
            Path tmp = dir.resolve(name + ".tmp");
            Files.writeString(tmp, Json.write(data), StandardCharsets.UTF_8);
            Files.move(tmp, dir.resolve(name), java.nio.file.StandardCopyOption.REPLACE_EXISTING);
        } catch (IOException ignored) { }
    }
}
