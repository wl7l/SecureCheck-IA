package br.com.securecheck.data;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/** Uma pergunta do quiz (enunciado, 4 alternativas e a explicação de cada uma). */
public class Question {

    public String stem = "";
    public List<String> options = new ArrayList<>();
    public int correct;
    /** Explicação para cada alternativa (aparece depois que a pessoa responde). */
    public List<String> explanations = new ArrayList<>();
    /** Assunto curto (usado no feedback: "senhas", "Pix falso"...). */
    public String topic = "";

    // respostas da pessoa
    public int chosen = -1;
    public boolean answered;

    public boolean isRight() {
        return answered && chosen == correct;
    }

    public String explanationFor(int i) {
        if (i >= 0 && i < explanations.size() && !explanations.get(i).isBlank()) return explanations.get(i);
        if (!explanations.isEmpty()) return explanations.get(Math.min(correct, explanations.size() - 1));
        return "";
    }

    public Map<String, Object> toJson() {
        return Json.map("stem", stem, "options", new ArrayList<Object>(options), "correct", (double) correct,
                "explanations", new ArrayList<Object>(explanations), "topic", topic,
                "chosen", (double) chosen, "answered", answered);
    }

    public static Question fromJson(Map<String, Object> m) {
        Question q = new Question();
        q.stem = Json.str(m, "stem", "");
        q.options = Json.strList(m, "options");
        q.correct = Json.integer(m, "correct", 0);
        q.explanations = Json.strList(m, "explanations");
        q.topic = Json.str(m, "topic", "");
        q.chosen = Json.integer(m, "chosen", -1);
        q.answered = Boolean.TRUE.equals(m.get("answered"));
        return q;
    }
}
