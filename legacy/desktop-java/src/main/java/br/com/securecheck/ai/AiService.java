package br.com.securecheck.ai;

import br.com.securecheck.data.Analysis;
import br.com.securecheck.data.Json;
import br.com.securecheck.data.Question;
import br.com.securecheck.data.QuizRecord;
import br.com.securecheck.data.Storage;

import java.io.File;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Random;

/**
 * Tudo que o app pede para a IA passa por aqui:
 *   1) analisar arquivos, prints, vídeos, PDFs, links e mensagens;
 *   2) criar perguntas novas para o quiz;
 *   3) escrever o feedback personalizado do quiz.
 *
 * Se não houver chave de IA ou internet, usa as versões "offline"
 * (análise local + banco de perguntas), para o app nunca travar.
 */
public class AiService {

    private final Storage st;
    private final Random rnd = new Random();

    public AiService(Storage st) {
        this.st = st;
    }

    /** Escolhe o provedor de acordo com os Ajustes (ou null se não tiver chave). */
    public AiProvider provider() {
        String key = st.provider + "|" + st.geminiKey + "|" + st.claudeKey + "|" + st.geminiModel + "|" + st.claudeModel + "|" + st.fastAi;
        if (key.equals(cachedKey)) return cached; // reaproveita (lembra qual modelo funcionou)
        AiProvider p = null;
        if ("claude".equals(st.provider) && !st.claudeKey.isBlank()) p = new ClaudeClient(st.claudeKey, st.claudeModel);
        else if (!st.geminiKey.isBlank()) p = new GeminiClient(st.geminiKey, st.geminiModel, st.fastAi);
        else if (!st.claudeKey.isBlank()) p = new ClaudeClient(st.claudeKey, st.claudeModel);
        cachedKey = key;
        cached = p;
        return p;
    }

    private String cachedKey;
    private AiProvider cached;

    public boolean configured() {
        return provider() != null;
    }

    public String engineName() {
        AiProvider p = provider();
        return p == null ? "offline" : p.name();
    }

    /** Teste rápido para a tela de configuração da IA. */
    public String test() throws AiProvider.AiException {
        AiProvider p = provider();
        if (p == null) throw new AiProvider.AiException("Cole uma chave antes de testar.", false);
        String r = p.complete("Responda só com JSON.", List.of(AiProvider.Part.text(
                "Responda {\"ok\": true, \"mensagem\": \"<uma saudação curta e simpática em português>\"}")), true, 1024);
        Map<String, Object> m = Json.parseObjectLenient(r);
        return m == null ? r : Json.str(m, "mensagem", "Conectado!");
    }

    // =================================================================== análise

    private String styleRule(boolean easy) {
        if (easy) {
            return "MODO FÁCIL LIGADO: escreva TUDO em linguagem super simples, como se explicasse para uma pessoa idosa "
                    + "ou que quase não usa tecnologia. Frases curtas, palavras do dia a dia, nada de termos técnicos "
                    + "(se precisar de um, explique com uma comparação do cotidiano). Seja carinhoso e tranquilizador.";
        }
        return "Linguagem: no 'resumo' use português claro e direto; no 'detalhado' use linguagem técnica de segurança da "
                + "informação (ex.: vetores de ataque, engenharia social, integridade do sistema, execução de código, "
                + "domínio, certificado), como um laudo técnico curto.";
    }

    private static final String ANALYSIS_SYSTEM =
            "Você é a inteligência do SecureCheck, um app brasileiro e amigável que ajuda pessoas a não caírem em golpes "
            + "digitais. O usuário envia um arquivo (foto, print de conversa, vídeo, áudio, PDF, documento, programa...) ou "
            + "escreve uma mensagem/link suspeito. Sua missão é dizer se aquilo é SEGURO, PERIGOSO ou INCERTO.\n\n"
            + "Regras do veredito:\n"
            + "- SEGURO: não há sinais de golpe, vírus, fraude ou roubo de dados e você tem boa confiança (ex.: foto comum, "
            + "documento normal sem macros, link oficial conhecido, mensagem banal).\n"
            + "- PERIGOSO: há sinais claros de golpe, phishing, malware, engenharia social, pedido de dinheiro/código/senha, "
            + "site falso, extensão disfarçada, promessa boa demais etc.\n"
            + "- INCERTO: não dá para ter certeza (conteúdo ilegível ou cortado, link desconhecido sem sinais claros, falta "
            + "contexto como quem mandou e se a pessoa esperava aquilo). Nesse caso preencha 'pergunta' com o que você "
            + "precisa saber para decidir.\n"
            + "Se for um print/foto de conversa, e-mail ou SMS, LEIA o texto da imagem e analise a mensagem. "
            + "Se for vídeo ou áudio, avalie o conteúdo (ex.: deepfake, pedido de dinheiro, falso suporte). "
            + "Leve em conta o relatório técnico local, mas a decisão é sua. Não invente fatos que não estão no conteúdo.\n\n"
            + "Responda SOMENTE com um JSON neste formato:\n"
            + "{\"veredito\": \"SEGURO\"|\"PERIGOSO\"|\"INCERTO\",\n"
            + " \"resumo\": \"1 ou 2 frases (máx. 190 caracteres), no estilo: 'O arquivo se trata de uma foto e não apresenta "
            + "riscos para a integridade do dispositivo.' ou 'O site se trata de um script malicioso oculto na página e "
            + "apresenta graves riscos...'\",\n"
            + " \"detalhado\": \"um parágrafo de 50 a 100 palavras explicando o porquê\",\n"
            + " \"sinais\": [\"até 5 sinais encontrados, curtos\"],\n"
            + " \"recomendacoes\": [\"até 4 dicas práticas do que fazer agora\"],\n"
            + " \"pergunta\": \"só se INCERTO: pergunta amigável pedindo a informação que falta; senão vazio\"}";

    public Analysis analyzeFile(File f, String extraInfo, boolean easy) {
        Inspector.Report rep = Inspector.inspectFile(f);
        Analysis a = new Analysis();
        a.name = f.getName();
        a.path = f.getAbsolutePath();
        a.kind = rep.kind;
        a.isText = false;
        a.extraInfo = extraInfo == null ? "" : extraInfo;

        AiProvider p = provider();
        if (p == null) return OfflineAnalyzer.fill(a, rep, easy, "Análise feita sem IA (nenhuma chave configurada).");

        List<AiProvider.Part> parts = new ArrayList<>();
        StringBuilder sb = new StringBuilder();
        sb.append("O usuário enviou um ARQUIVO para verificar.\n\nRelatório técnico local:\n").append(rep.asText());
        if (rep.textContent != null) {
            String t = rep.textContent.length() > 20000 ? rep.textContent.substring(0, 20000) + "\n[...cortado...]" : rep.textContent;
            sb.append("\nConteúdo do arquivo (texto):\n<<<\n").append(t).append("\n>>>\n");
        }
        boolean attached = false;
        if (rep.attach != null && p.supports(rep.attachMime)) {
            parts.add(AiProvider.Part.file(rep.attach, rep.attachMime, f.getName()));
            attached = true;
            sb.append("\nO arquivo está anexado a esta mensagem: analise o conteúdo dele.");
        } else if (rep.attach != null) {
            sb.append("\nObservação: esta IA não consegue abrir este tipo de mídia (").append(rep.attachMime)
                    .append("). Avalie só pelo relatório; se não der para ter certeza, use INCERTO.");
        } else {
            sb.append("\nO conteúdo binário não foi anexado; avalie pelo relatório técnico.");
        }
        if (!a.extraInfo.isBlank()) sb.append("\n\nInformações extras que o usuário contou: ").append(a.extraInfo);
        sb.append("\n\n").append(styleRule(easy));
        parts.add(AiProvider.Part.text(sb.toString()));
        return callAnalysis(p, parts, a, rep, easy, attached);
    }

    public Analysis analyzeText(String text, String extraInfo, boolean easy) {
        Inspector.Report rep = Inspector.inspectText(text);
        Analysis a = new Analysis();
        a.name = text.trim();
        a.kind = rep.kind;
        a.isText = true;
        a.extraInfo = extraInfo == null ? "" : extraInfo;

        AiProvider p = provider();
        if (p == null) return OfflineAnalyzer.fill(a, rep, easy, "Análise feita sem IA (nenhuma chave configurada).");

        StringBuilder sb = new StringBuilder();
        sb.append("O usuário escreveu/colou isto para verificar (pode ser uma mensagem recebida, um link ou um relato do que aconteceu):\n<<<\n")
                .append(text.length() > 15000 ? text.substring(0, 15000) : text).append("\n>>>\n\nRelatório técnico local:\n")
                .append(rep.asText());
        if (!a.extraInfo.isBlank()) sb.append("\nInformações extras que o usuário contou depois: ").append(a.extraInfo);
        sb.append("\nSe for um link, avalie o domínio (imitação de marcas, terminações suspeitas, iscas como prêmio/bet/bônus). ")
                .append("Se for um relato, oriente a pessoa sobre o que fazer.\n\n").append(styleRule(easy));
        return callAnalysis(p, List.of(AiProvider.Part.text(sb.toString())), a, rep, easy, false);
    }

    private Analysis callAnalysis(AiProvider p, List<AiProvider.Part> parts, Analysis a, Inspector.Report rep, boolean easy, boolean attached) {
        try {
            String out = p.complete(ANALYSIS_SYSTEM, parts, true, 8192);
            Map<String, Object> m = Json.parseObjectLenient(out);
            if (m == null) throw new AiProvider.AiException("A IA respondeu num formato inesperado.", false);
            String v = Json.str(m, "veredito", "INCERTO").toUpperCase(Locale.ROOT);
            a.verdict = v.contains("PERIG") ? Analysis.Verdict.PERIGOSO : v.contains("SEGUR") ? Analysis.Verdict.SEGURO : Analysis.Verdict.INCERTO;
            a.simple = Json.str(m, "resumo", "").trim();
            a.detailed = Json.str(m, "detalhado", "").trim();
            a.signals = Json.strList(m, "sinais");
            a.tips = Json.strList(m, "recomendacoes");
            a.question = a.verdict == Analysis.Verdict.INCERTO ? Json.str(m, "pergunta", "").trim() : "";
            if (a.simple.isEmpty()) a.simple = a.detailed;
            if (a.detailed.isEmpty()) a.detailed = a.simple;
            // segurança extra: sinais locais graves não deixam marcar como seguro
            if (a.verdict == Analysis.Verdict.SEGURO && rep.risk >= 60) {
                a.verdict = Analysis.Verdict.INCERTO;
                a.simple = easy
                        ? "A IA não viu problema, mas o SecureCheck achou coisas estranhas dentro do arquivo. Na dúvida, não abra."
                        : "A IA não identificou ameaça, mas a inspeção técnica encontrou sinais de risco neste arquivo. Recomenda-se não executá-lo.";
                a.signals.addAll(0, rep.redFlags.subList(0, Math.min(3, rep.redFlags.size())));
                if (a.question.isEmpty()) a.question = "Você conhece quem mandou isso e estava esperando por esse arquivo?";
            }
            a.engine = p.name();
            a.offline = false;
            return a;
        } catch (AiProvider.AiException e) {
            return OfflineAnalyzer.fill(a, rep, easy, "Não deu para usar a IA agora: " + e.getMessage());
        } catch (RuntimeException e) {
            return OfflineAnalyzer.fill(a, rep, easy, "Não deu para usar a IA agora (" + e.getClass().getSimpleName() + ").");
        }
    }

    // =================================================================== quiz

    /** Os 5 temas do quiz. */
    public static final String[] THEMES = {"Geral", "Golpes no WhatsApp e Pix", "Senhas e contas", "Sites e compras online", "Redes sociais e privacidade"};

    private static final String[][] FOCUS = {
            {"phishing por e-mail", "engenharia social", "vírus e malware", "ransomware", "Wi-Fi público", "atualizações do sistema",
                    "backup", "deepfake e IA usada em golpes", "spyware e stalkerware", "golpe do falso suporte técnico", "QR Code falso",
                    "golpe do falso funcionário do banco", "aplicativos fora da loja oficial", "golpe da falsa central de cartão"},
            {"golpe do 'mudei de número'", "Pix agendado e Pix falso", "clonagem de WhatsApp pelo código de 6 dígitos",
                    "falso parente pedindo dinheiro", "comprovante de Pix falso", "verificação em duas etapas do WhatsApp",
                    "golpe do falso emprego por mensagem", "links de promoção em grupos", "golpe do Pix errado ('te mandei por engano')",
                    "chave Pix aleatória vs CPF", "limite de Pix noturno", "golpe do bilhete premiado digital"},
            {"senha forte e frase-senha", "gerenciador de senhas", "reutilização de senhas", "verificação em duas etapas (2FA)",
                    "códigos SMS e autenticador", "vazamento de dados", "perguntas de segurança", "bloqueio de tela do celular",
                    "senha no navegador", "chaves de acesso (passkeys)", "conta invadida: o que fazer", "compartilhar senha com outras pessoas"},
            {"cadeado e HTTPS", "certificado digital do site", "lojas falsas e preço bom demais", "boleto falso",
                    "anúncio patrocinado falso", "domínio parecido com o oficial", "Reclame Aqui e CNPJ", "cartão virtual",
                    "golpe da falsa entrega/taxa dos Correios", "marketplace e pagamento fora da plataforma", "sites de apostas falsos",
                    "extensões de navegador perigosas"},
            {"configurações de privacidade", "excesso de exposição (oversharing)", "localização em tempo real", "perfis falsos",
                    "golpe do falso sorteio no Instagram", "conta de influenciador clonada", "fotos de documentos e crianças",
                    "quizzes e testes que coletam dados", "fake news e checagem", "sextorsão e chantagem", "cyberbullying", "permissões de aplicativos"}
    };

    public static String themeShort(String theme) {
        switch (theme) {
            case "Golpes no WhatsApp e Pix": return "WhatsApp";
            case "Senhas e contas": return "Senhas";
            case "Sites e compras online": return "Sites";
            case "Redes sociais e privacidade": return "Redes";
            default: return theme;
        }
    }

    /** Resultado da geração de quiz. */
    public static class QuizResult {
        public List<Question> questions = new ArrayList<>();
        public boolean offline;
        public String note = "";
    }

    public QuizResult makeQuiz(String theme, int n, boolean easy) {
        QuizResult res = new QuizResult();
        AiProvider p = provider();
        if (p != null) {
            try {
                res.questions = askQuizParallel(p, theme, n, easy);
                if (res.questions.size() >= Math.min(n, 3)) {
                    List<String> stems = new ArrayList<>();
                    for (Question q : res.questions) stems.add(q.stem.length() > 140 ? q.stem.substring(0, 140) : q.stem);
                    st.rememberStems(stems);
                    return res;
                }
                res.note = "A IA mandou poucas perguntas, completei com o banco do app.";
            } catch (AiProvider.AiException e) {
                res.note = e.getMessage();
            } catch (RuntimeException e) {
                res.note = "A IA respondeu num formato inesperado.";
            }
        } else {
            res.note = "Sem IA configurada: usando o banco de perguntas do app.";
        }
        res.offline = true;
        List<Question> bank = QuizBank.pick(theme, n, easy, rnd);
        // completa o que faltou
        List<Question> merged = new ArrayList<>(res.questions);
        for (Question q : bank) if (merged.size() < n) merged.add(q);
        res.questions = merged;
        return res;
    }

    /**
     * Pede as perguntas em pedaços de até 3, todos ao mesmo tempo.
     * Assim 10 perguntas demoram quase o mesmo que 3 (a IA escreve cada pedaço em paralelo).
     */
    private List<Question> askQuizParallel(AiProvider p, String theme, int n, boolean easy) throws AiProvider.AiException {
        int ti = 0;
        for (int i = 0; i < THEMES.length; i++) if (THEMES[i].equals(theme)) ti = i;
        List<String> foci = new ArrayList<>();
        if (ti == 0) for (String[] f : FOCUS) Collections.addAll(foci, f);
        else Collections.addAll(foci, FOCUS[ti]);
        Collections.shuffle(foci, rnd);
        while (foci.size() < n) foci.addAll(new ArrayList<>(foci));

        List<java.util.concurrent.Future<List<Question>>> parts = new ArrayList<>();
        java.util.concurrent.ExecutorService pool = java.util.concurrent.Executors.newFixedThreadPool(4);
        try {
            for (int start = 0; start < n; start += 3) {
                int size = Math.min(3, n - start);
                List<String> chosen = new ArrayList<>(foci.subList(start, start + size));
                parts.add(pool.submit(() -> askQuiz(p, theme, size, easy, chosen)));
            }
            List<Question> all = new ArrayList<>();
            AiProvider.AiException firstError = null;
            for (java.util.concurrent.Future<List<Question>> f : parts) {
                try {
                    all.addAll(f.get(150, java.util.concurrent.TimeUnit.SECONDS));
                } catch (java.util.concurrent.ExecutionException e) {
                    if (e.getCause() instanceof AiProvider.AiException && firstError == null) firstError = (AiProvider.AiException) e.getCause();
                } catch (Exception e) {
                    if (firstError == null) firstError = new AiProvider.AiException("A IA demorou demais para responder.", true);
                }
            }
            if (all.isEmpty() && firstError != null) throw firstError;
            return all;
        } finally {
            pool.shutdownNow();
        }
    }

    private List<Question> askQuiz(AiProvider p, String theme, int n, boolean easy, List<String> chosen) throws AiProvider.AiException {

        String system = "Você cria quizzes de segurança digital para o SecureCheck, um app brasileiro, amigável e didático. "
                + "Cada pergunta é um CENÁRIO realista do dia a dia no Brasil seguido de uma pergunta, no estilo:\n"
                + "\"Um usuário recebe uma mensagem em seu aplicativo de mensageria (como o WhatsApp) vinda de um número "
                + "desconhecido, mas que usa a foto de perfil de um familiar dele. A mensagem diz: 'Oi, mudei de número...'. "
                + "Esse cenário descreve uma tática comum de:\"\n"
                + "Regras:\n"
                + "- Exatamente 4 alternativas CURTAS (no máximo 26 caracteres cada, ex.: 'Phishing', 'Roubo de identidade', "
                + "'Ignorar e bloquear'), plausíveis e diferentes entre si; só UMA correta.\n"
                + "- 'explicacoes' tem 4 textos, um para cada alternativa (na mesma ordem). Para a correta: comece com algo como "
                + "'Isso mesmo!' e explique. Para as erradas: explique o que aquela alternativa significa, por que não serve "
                + "nesse caso e diga qual é a resposta certa. Tom amigável, máximo 220 caracteres cada.\n"
                + "- Varie bastante: nada de perguntas repetidas ou parecidas entre si.\n"
                + (easy ? "- MODO FÁCIL: linguagem super simples para pessoas com pouco estudo e pouca familiaridade com "
                + "tecnologia. Enunciado curto (até 260 caracteres), palavras do dia a dia, sem siglas ou termos técnicos; as "
                + "alternativas podem ser ações simples (ex.: 'Ligar para a pessoa').\n"
                : "- Enunciado com 220 a 480 caracteres, pode usar termos técnicos corretos.\n")
                + "Responda SOMENTE com JSON: {\"perguntas\": [{\"enunciado\": \"...\", \"alternativas\": [\"a\",\"b\",\"c\",\"d\"], "
                + "\"correta\": 0, \"explicacoes\": [\"...\",\"...\",\"...\",\"...\"], \"assunto\": \"tema curto\"}]}";
        StringBuilder u = new StringBuilder();
        u.append("Tema do quiz: ").append(theme).append(".\nCrie ").append(n).append(" perguntas NOVAS. Use um destes focos para cada pergunta, na ordem: ")
                .append(String.join("; ", chosen)).append(".\nSemente de variedade: ").append(rnd.nextInt(1_000_000)).append('.');
        if (!st.recentStems.isEmpty()) {
            u.append("\nNÃO repita nem faça parecido com estas perguntas já usadas:\n");
            for (int i = 0; i < Math.min(25, st.recentStems.size()); i++) u.append("- ").append(st.recentStems.get(i)).append('\n');
        }
        String out = p.complete(system, List.of(AiProvider.Part.text(u.toString())), true, 6000);
        Map<String, Object> m = Json.parseObjectLenient(out);
        if (m == null) throw new AiProvider.AiException("A IA respondeu num formato inesperado.", false);
        List<Question> qs = new ArrayList<>();
        for (Object o : Json.asList(m.get("perguntas"))) {
            Map<String, Object> qm = Json.asMap(o);
            Question q = new Question();
            q.stem = Json.str(qm, "enunciado", "").trim();
            q.options = Json.strList(qm, "alternativas");
            q.correct = Json.integer(qm, "correta", 0);
            q.explanations = Json.strList(qm, "explicacoes");
            q.topic = Json.str(qm, "assunto", "");
            if (q.stem.isEmpty() || q.options.size() != 4 || q.correct < 0 || q.correct > 3) continue;
            while (q.explanations.size() < 4) q.explanations.add("");
            shuffle(q);
            qs.add(q);
            if (qs.size() == n) break;
        }
        return qs;
    }

    /** Embaralha as alternativas (a IA às vezes deixa a certa sempre na mesma letra). */
    private void shuffle(Question q) {
        List<Integer> idx = new ArrayList<>(List.of(0, 1, 2, 3));
        Collections.shuffle(idx, rnd);
        List<String> o = new ArrayList<>(), e = new ArrayList<>();
        int newCorrect = 0;
        for (int i = 0; i < 4; i++) {
            o.add(q.options.get(idx.get(i)));
            e.add(q.explanations.get(idx.get(i)));
            if (idx.get(i) == q.correct) newCorrect = i;
        }
        q.options = o;
        q.explanations = e;
        q.correct = newCorrect;
    }

    /** Feedback personalizado e amigável do quiz. */
    public String feedback(QuizRecord r, boolean easy) {
        AiProvider p = provider();
        if (p != null) {
            try {
                StringBuilder u = new StringBuilder();
                u.append("Tema: ").append(r.theme).append(". Acertos: ").append(r.correct()).append(" de ").append(r.total()).append(".\n");
                for (int i = 0; i < r.questions.size(); i++) {
                    Question q = r.questions.get(i);
                    u.append("Questão ").append(i + 1).append(" (").append(q.topic.isEmpty() ? "sem assunto" : q.topic).append("): ")
                            .append(q.stem.length() > 220 ? q.stem.substring(0, 220) + "..." : q.stem).append("\n  Resposta certa: ")
                            .append(q.options.get(q.correct)).append(" | Pessoa respondeu: ")
                            .append(q.chosen >= 0 ? q.options.get(q.chosen) : "(não respondeu)")
                            .append(q.isRight() ? " ✔" : " ✘").append('\n');
                }
                String sys = "Você é o SecureCheck, um app amigável de segurança digital. Escreva o feedback do quiz que a pessoa "
                        + "acabou de fazer, em português do Brasil, falando diretamente com ela (você). Entre 60 e 110 palavras, um "
                        + "único parágrafo. Comente o desempenho com a porcentagem, elogie o que ela acertou, cite as questões que ela "
                        + "errou pelo número e explique a confusão que ela fez (o que respondeu x o que era certo), e termine com uma "
                        + "dica prática e uma frase motivadora. Nada de listas."
                        + (easy ? " MODO FÁCIL: palavras muito simples, frases curtas, sem termos técnicos, tom carinhoso." : "")
                        + " Responda SOMENTE com JSON: {\"feedback\": \"...\"}";
                String out = p.complete(sys, List.of(AiProvider.Part.text(u.toString())), true, 4096);
                Map<String, Object> m = Json.parseObjectLenient(out);
                String fb = m == null ? "" : Json.str(m, "feedback", "").trim();
                if (!fb.isEmpty()) return fb;
            } catch (Exception ignored) { }
        }
        return QuizBank.offlineFeedback(r, easy);
    }
}
