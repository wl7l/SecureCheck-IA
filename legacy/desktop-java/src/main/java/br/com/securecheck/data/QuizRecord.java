package br.com.securecheck.data;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/** Um quiz feito (aparece em "Últimos quizzes"). */
public class QuizRecord {

    public String theme = "Geral";
    public long date = System.currentTimeMillis();
    public List<Question> questions = new ArrayList<>();
    public String feedback = "";
    public boolean easy;

    public int total() {
        return questions.size();
    }

    public int correct() {
        int c = 0;
        for (Question q : questions) if (q.isRight()) c++;
        return c;
    }

    /** Foi bem? (60% ou mais) */
    public boolean good() {
        return total() > 0 && correct() * 100 / total() >= 60;
    }

    public Map<String, Object> toJson() {
        List<Object> qs = new ArrayList<>();
        for (Question q : questions) qs.add(q.toJson());
        return Json.map("theme", theme, "date", (double) date, "questions", qs, "feedback", feedback, "easy", easy);
    }

    public static QuizRecord fromJson(Map<String, Object> m) {
        QuizRecord r = new QuizRecord();
        r.theme = Json.str(m, "theme", "Geral");
        Object d = m.get("date");
        if (d instanceof Number) r.date = ((Number) d).longValue();
        for (Object o : Json.asList(m.get("questions"))) r.questions.add(Question.fromJson(Json.asMap(o)));
        r.feedback = Json.str(m, "feedback", "");
        r.easy = Boolean.TRUE.equals(m.get("easy"));
        return r;
    }
}
