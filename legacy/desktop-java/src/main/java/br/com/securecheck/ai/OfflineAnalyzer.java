package br.com.securecheck.ai;

import br.com.securecheck.data.Analysis;

import java.util.ArrayList;
import java.util.List;

/**
 * Plano B quando a IA não está disponível: monta um resultado só com
 * a análise local (assinatura do arquivo, macros, links suspeitos...).
 * Por ser mais limitado, na dúvida ele marca como INCERTO (amarelo).
 */
public final class OfflineAnalyzer {

    private OfflineAnalyzer() { }

    public static Analysis fill(Analysis a, Inspector.Report r, boolean easy, String reason) {
        a.offline = true;
        a.engine = "offline";
        a.signals = new ArrayList<>(r.redFlags.subList(0, Math.min(5, r.redFlags.size())));
        boolean media = a.kind == Analysis.Kind.IMAGEM || a.kind == Analysis.Kind.VIDEO || a.kind == Analysis.Kind.AUDIO;
        String what = what(a);

        if (r.risk >= 45) {
            a.verdict = Analysis.Verdict.PERIGOSO;
            a.simple = easy
                    ? what + " tem cara de golpe. É melhor não abrir e apagar."
                    : what + " apresenta sinais fortes de golpe ou código malicioso e oferece riscos para o dispositivo.";
        } else if (r.risk <= 8 && r.redFlags.isEmpty() && (media || a.kind == Analysis.Kind.DOCUMENTO) && !a.isText) {
            a.verdict = Analysis.Verdict.SEGURO;
            a.simple = easy
                    ? what + " parece normal e não deve fazer mal ao seu aparelho."
                    : what + " não apresenta sinais técnicos de risco para a integridade do dispositivo.";
        } else {
            a.verdict = Analysis.Verdict.INCERTO;
            a.simple = easy
                    ? "Não deu para ter certeza se isso é seguro. Vamos com calma."
                    : "Não foi possível concluir com segurança se " + lower(what) + " é confiável; há pontos que exigem atenção.";
            a.question = a.isText
                    ? "Quem te mandou isso? Você conhece a pessoa ou a empresa e estava esperando essa mensagem?"
                    : "De onde veio esse arquivo? Você conhece quem mandou e estava esperando por ele?";
        }

        StringBuilder d = new StringBuilder();
        if (easy) {
            if (a.verdict == Analysis.Verdict.PERIGOSO) d.append("O SecureCheck olhou com cuidado e encontrou coisas que golpistas costumam usar. ");
            else if (a.verdict == Analysis.Verdict.SEGURO) d.append("O SecureCheck olhou o arquivo por dentro e não encontrou nada esquisito. ");
            else d.append("O SecureCheck olhou com cuidado, mas sozinho não conseguiu decidir. ");
            if (!r.redFlags.isEmpty()) d.append("O que chamou a atenção: ").append(lowerFirst(r.redFlags.get(0))).append(". ");
            d.append("Na dúvida, não clique, não pague e não passe códigos ou senhas. Pergunte a alguém de confiança.");
        } else {
            d.append("Inspeção local realizada: ").append(r.realType.toLowerCase()).append(". ");
            if (!r.redFlags.isEmpty()) d.append("Indicadores de risco: ").append(String.join("; ", r.redFlags)).append(". ");
            if (!r.goodSigns.isEmpty()) d.append("Indicadores positivos: ").append(String.join("; ", r.goodSigns)).append(". ");
            d.append("Esta avaliação considera apenas assinatura, estrutura e padrões textuais, sem análise semântica por IA; ")
                    .append("conteúdo visual (prints, vídeos) não pôde ser interpretado.");
        }
        a.detailed = d.toString();

        List<String> tips = new ArrayList<>();
        if (a.verdict != Analysis.Verdict.SEGURO) {
            tips.add("Não clique em links nem abra anexos até ter certeza");
            tips.add("Confirme por outro canal (ligue para a pessoa ou empresa)");
            tips.add("Nunca envie senhas, códigos ou Pix com pressa");
        } else {
            tips.add("Mesmo assim, só abra arquivos de quem você conhece");
        }
        a.tips = tips;
        if (reason != null) a.signals.add(0, reason + " Configure em Ajustes > Inteligência artificial.");
        return a;
    }

    private static String what(Analysis a) {
        switch (a.kind) {
            case SITE: return "O site";
            case IMAGEM: return "A imagem";
            case VIDEO: return "O vídeo";
            case AUDIO: return "O áudio";
            case DOCUMENTO: return "O documento";
            case MENSAGEM: return "A mensagem";
            default: return "O arquivo";
        }
    }

    private static String lower(String s) {
        return s.substring(0, 1).toLowerCase() + s.substring(1);
    }

    private static String lowerFirst(String s) {
        return s.isEmpty() ? s : Character.toLowerCase(s.charAt(0)) + s.substring(1);
    }
}
