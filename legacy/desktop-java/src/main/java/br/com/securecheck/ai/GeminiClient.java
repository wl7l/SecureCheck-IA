package br.com.securecheck.ai;

import br.com.securecheck.data.Json;

import java.net.http.HttpResponse;
import java.util.ArrayList;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * IA do Google (Gemini). Tem plano gratuito: é só criar uma chave em
 * https://aistudio.google.com/apikey e colar nos Ajustes do app.
 *
 * Entende texto, imagens, PDFs, áudios e vídeos.
 */
public class GeminiClient implements AiProvider {

    private static final String BASE = System.getProperty("securecheck.gemini.url", "https://generativelanguage.googleapis.com");
    /** Arquivos maiores que isso são enviados pela "File API" do Gemini. */
    private static final int INLINE_LIMIT = 14 * 1024 * 1024;

    private final String key;
    private final String preferredModel;
    private String workingModel;

    /** true = modelo Flash-Lite (bem mais rápido); false = Flash (mais caprichado). */
    private final boolean fast;
    /** Modelos que recusaram a configuração de "pensamento" (aí mandamos sem ela). */
    private final java.util.Set<String> noThinkingConfig = java.util.concurrent.ConcurrentHashMap.newKeySet();

    public GeminiClient(String key, String model) {
        this(key, model, false);
    }

    public GeminiClient(String key, String model, boolean fast) {
        this.key = key.trim();
        this.fast = fast;
        this.preferredModel = fast ? "gemini-flash-lite-latest"
                : (model == null || model.isBlank() ? "gemini-flash-latest" : model.trim());
    }

    @Override
    public String name() {
        return fast ? "Gemini rápido" : "Gemini";
    }

    @Override
    public boolean supports(String mime) {
        if (mime == null) return false;
        return mime.startsWith("image/") || mime.startsWith("video/") || mime.startsWith("audio/")
                || mime.equals("application/pdf") || mime.startsWith("text/");
    }

    /** Modelos testados em ordem (se um não existir mais, tenta o próximo). */
    private List<String> models() {
        Set<String> s = new LinkedHashSet<>();
        if (workingModel != null) s.add(workingModel);
        s.add(preferredModel);
        if (fast) {
            s.add("gemini-3.5-flash-lite");
            s.add("gemini-3.1-flash-lite");
            s.add("gemini-2.5-flash-lite");
        }
        s.add("gemini-flash-latest");
        s.add("gemini-3.8-flash");
        s.add("gemini-3.6-flash");
        s.add("gemini-3.5-flash");
        s.add("gemini-2.5-flash");
        s.add("gemini-flash-lite-latest");
        return new ArrayList<>(s);
    }

    @Override
    public String complete(String system, List<Part> parts, boolean wantJson, int maxTokens) throws AiException {
        List<Object> ps = new ArrayList<>();
        for (Part p : parts) {
            if (p.isText()) {
                ps.add(Json.map("text", p.text));
            } else if (p.data.length > INLINE_LIMIT) {
                String uri = upload(p);
                ps.add(Json.map("file_data", Json.map("mime_type", p.mime, "file_uri", uri)));
            } else {
                ps.add(Json.map("inline_data", Json.map("mime_type", p.mime,
                        "data", Base64.getEncoder().encodeToString(p.data))));
            }
        }
        AiException last = null;
        for (String model : models()) {
            try {
                boolean withThinking = !noThinkingConfig.contains(model);
                HttpResponse<String> r = send(model, system, ps, wantJson, maxTokens, withThinking);
                if (r.statusCode() == 400 && withThinking && r.body().toLowerCase().contains("thinking")) {
                    // este modelo não aceita a configuração de pensamento: manda de novo sem ela
                    noThinkingConfig.add(model);
                    r = send(model, system, ps, wantJson, maxTokens, false);
                }
                if (r.statusCode() == 404) {
                    last = new AiException("O modelo " + model + " não está disponível.", false);
                    continue; // tenta o próximo modelo
                }
                if (r.statusCode() != 200) throw error(r);
                workingModel = model;
                return extractText(r.body());
            } catch (AiException e) {
                throw e;
            } catch (java.net.http.HttpTimeoutException e) {
                throw new AiException("A IA demorou demais para responder. Tente de novo.", true);
            } catch (java.io.IOException e) {
                throw new AiException("Sem conexão com a internet (ou a rede bloqueou o acesso à IA).", true);
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
                throw new AiException("Análise interrompida.", true);
            }
        }
        throw last != null ? last : new AiException("Nenhum modelo do Gemini respondeu.", false);
    }

    /**
     * Monta e envia o pedido. O "thinkingConfig" deixa o modelo pensar POUCO antes de
     * responder — é isso que deixa as respostas rápidas (o padrão do Gemini 3 pensa muito).
     */
    private HttpResponse<String> send(String model, String system, List<Object> ps, boolean wantJson,
                                      int maxTokens, boolean thinking) throws java.io.IOException, InterruptedException {
        Map<String, Object> gen = new LinkedHashMap<>();
        gen.put("temperature", 1.0);
        gen.put("maxOutputTokens", (double) maxTokens);
        if (wantJson) gen.put("responseMimeType", "application/json");
        if (thinking) {
            if (model.contains("2.5")) gen.put("thinkingConfig", Json.map("thinkingBudget", 0.0));
            else gen.put("thinkingConfig", Json.map("thinkingLevel", "low"));
        }
        Map<String, Object> body = Json.map(
                "system_instruction", Json.map("parts", List.of(Json.map("text", system))),
                "contents", List.of(Json.map("role", "user", "parts", ps)),
                "generationConfig", gen);
        return Http.post(BASE + "/v1beta/models/" + model + ":generateContent",
                Map.of("Content-Type", "application/json", "x-goog-api-key", key), Json.write(body), 120);
    }

    private String extractText(String body) throws AiException {
        Map<String, Object> m = Json.asMap(Json.parse(body));
        List<Object> cands = Json.asList(m.get("candidates"));
        if (cands.isEmpty()) {
            Map<String, Object> fb = Json.asMap(m.get("promptFeedback"));
            String reason = Json.str(fb, "blockReason", "");
            throw new AiException(reason.isEmpty() ? "A IA não respondeu nada." : "A IA se recusou a analisar este conteúdo (" + reason + ").", false);
        }
        Map<String, Object> c = Json.asMap(cands.get(0));
        StringBuilder sb = new StringBuilder();
        for (Object o : Json.asList(Json.asMap(c.get("content")).get("parts"))) {
            Map<String, Object> part = Json.asMap(o);
            if (Boolean.TRUE.equals(part.get("thought"))) continue;
            if (part.get("text") != null) sb.append(part.get("text"));
        }
        if (sb.length() == 0) {
            String why = Json.str(c, "finishReason", "?");
            throw new AiException("MAX_TOKENS".equals(why)
                    ? "A IA não terminou a resposta a tempo. Tente de novo."
                    : "A IA respondeu vazio (" + why + ").", false);
        }
        return sb.toString();
    }

    private AiException error(HttpResponse<String> r) {
        String msg = "";
        try {
            msg = Json.str(Json.asMap(Json.asMap(Json.parse(r.body())).get("error")), "message", "");
        } catch (Exception ignored) { }
        int s = r.statusCode();
        if (s == 400 && msg.toLowerCase().contains("api key")) return new AiException("A chave do Gemini é inválida. Confira em Ajustes > Inteligência artificial.", false);
        if (s == 401 || s == 403) return new AiException("A chave do Gemini não tem permissão. Confira em Ajustes > Inteligência artificial.", false);
        if (s == 429) return new AiException("Limite de uso da IA atingido por agora. Espere um minutinho e tente de novo.", false);
        if (s >= 500) return new AiException("O serviço do Gemini está instável agora. Tente de novo daqui a pouco.", true);
        return new AiException("Erro do Gemini (" + s + "): " + msg, false);
    }

    /** Envia arquivos grandes (ex.: vídeos) pela File API e espera ficarem prontos. */
    private String upload(Part p) throws AiException {
        try {
            HttpResponse<String> start = Http.post(BASE + "/upload/v1beta/files",
                    Map.of("x-goog-api-key", key,
                            "X-Goog-Upload-Protocol", "resumable",
                            "X-Goog-Upload-Command", "start",
                            "X-Goog-Upload-Header-Content-Length", Integer.toString(p.data.length),
                            "X-Goog-Upload-Header-Content-Type", p.mime,
                            "Content-Type", "application/json"),
                    Json.write(Json.map("file", Json.map("display_name", p.fileName == null ? "arquivo" : p.fileName))), 60);
            if (start.statusCode() != 200) throw error(start);
            String url = start.headers().firstValue("x-goog-upload-url").orElseThrow();
            HttpResponse<String> up = Http.postBytes(url,
                    Map.of("X-Goog-Upload-Offset", "0", "X-Goog-Upload-Command", "upload, finalize"), p.data, 600);
            if (up.statusCode() != 200) throw error(up);
            Map<String, Object> file = Json.asMap(Json.asMap(Json.parse(up.body())).get("file"));
            String name = Json.str(file, "name", "");
            String uri = Json.str(file, "uri", "");
            String state = Json.str(file, "state", "ACTIVE");
            long until = System.currentTimeMillis() + 180_000;
            while ("PROCESSING".equals(state) && System.currentTimeMillis() < until) {
                Thread.sleep(2500);
                HttpResponse<String> g = Http.get(BASE + "/v1beta/" + name, Map.of("x-goog-api-key", key), 30);
                if (g.statusCode() != 200) break;
                state = Json.str(Json.asMap(Json.parse(g.body())), "state", "ACTIVE");
            }
            if ("FAILED".equals(state)) throw new AiException("O Gemini não conseguiu processar este arquivo.", false);
            return uri;
        } catch (AiException e) {
            throw e;
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new AiException("Envio interrompido.", true);
        } catch (Exception e) {
            throw new AiException("Não consegui enviar o arquivo para a IA (" + e.getClass().getSimpleName() + ").", true);
        }
    }
}
