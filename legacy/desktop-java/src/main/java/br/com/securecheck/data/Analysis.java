package br.com.securecheck.data;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/** Resultado de uma verificação (o que aparece na tela de resultado e no histórico). */
public class Analysis {

    /** Verde, vermelho ou amarelo. */
    public enum Verdict { SEGURO, PERIGOSO, INCERTO }

    /** O que foi analisado (aparece como "Site:", "Imagem:"... no histórico). */
    public enum Kind {
        SITE("Site"), IMAGEM("Imagem"), VIDEO("Vídeo"), AUDIO("Áudio"), DOCUMENTO("Documento"),
        ARQUIVO("Arquivo"), MENSAGEM("Mensagem");

        public final String label;

        Kind(String label) {
            this.label = label;
        }
    }

    public String id = Long.toString(System.currentTimeMillis(), 36);
    public long date = System.currentTimeMillis();
    public Kind kind = Kind.ARQUIVO;
    /** Nome do arquivo ou o texto digitado. */
    public String name = "";
    /** true se foi texto/link digitado (mostra o ícone de mensagem). */
    public boolean isText;
    public Verdict verdict = Verdict.INCERTO;
    public String simple = "";
    public String detailed = "";
    public List<String> signals = new ArrayList<>();
    public List<String> tips = new ArrayList<>();
    /** Pergunta que a IA faz quando precisa de mais informação (resultado amarelo). */
    public String question = "";
    /** Nome do motor que fez a análise (ex.: "Gemini") ou "offline". */
    public String engine = "";
    public boolean offline;
    /** Caminho do arquivo analisado (para reanalisar com mais informações). */
    public String path = "";
    public String extraInfo = "";

    public String verdictWord() {
        switch (verdict) {
            case SEGURO: return "Seguro";
            case PERIGOSO: return "Perigoso";
            default: return "Inconclusivo";
        }
    }

    public Map<String, Object> toJson() {
        return Json.map("id", id, "date", (double) date, "kind", kind.name(), "name", name, "isText", isText,
                "verdict", verdict.name(), "simple", simple, "detailed", detailed,
                "signals", new ArrayList<Object>(signals), "tips", new ArrayList<Object>(tips),
                "question", question, "engine", engine, "offline", offline, "path", path, "extraInfo", extraInfo);
    }

    public static Analysis fromJson(Map<String, Object> m) {
        Analysis a = new Analysis();
        a.id = Json.str(m, "id", a.id);
        Object d = m.get("date");
        if (d instanceof Number) a.date = ((Number) d).longValue();
        try { a.kind = Kind.valueOf(Json.str(m, "kind", "ARQUIVO")); } catch (Exception ignored) { }
        a.name = Json.str(m, "name", "");
        a.isText = Boolean.TRUE.equals(m.get("isText"));
        try { a.verdict = Verdict.valueOf(Json.str(m, "verdict", "INCERTO")); } catch (Exception ignored) { }
        a.simple = Json.str(m, "simple", "");
        a.detailed = Json.str(m, "detailed", "");
        a.signals = Json.strList(m, "signals");
        a.tips = Json.strList(m, "tips");
        a.question = Json.str(m, "question", "");
        a.engine = Json.str(m, "engine", "");
        a.offline = Boolean.TRUE.equals(m.get("offline"));
        a.path = Json.str(m, "path", "");
        a.extraInfo = Json.str(m, "extraInfo", "");
        return a;
    }
}
