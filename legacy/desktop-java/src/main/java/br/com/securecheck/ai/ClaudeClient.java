package br.com.securecheck.ai;

import br.com.securecheck.data.Json;

import java.net.http.HttpResponse;
import java.util.ArrayList;
import java.util.Base64;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * IA da Anthropic (Claude). Precisa de uma chave de https://console.anthropic.com
 * Entende texto, imagens e PDFs (vídeo e áudio não).
 */
public class ClaudeClient implements AiProvider {

    private final String key;
    private final String preferredModel;
    private String workingModel;

    public ClaudeClient(String key, String model) {
        this.key = key.trim();
        this.preferredModel = model == null || model.isBlank() ? "claude-haiku-5-5" : model.trim();
    }

    @Override
    public String name() {
        return "Claude";
    }

    @Override
    public boolean supports(String mime) {
        if (mime == null) return false;
        return mime.equals("image/png") || mime.equals("image/jpeg") || mime.equals("image/gif")
                || mime.equals("image/webp") || mime.equals("application/pdf");
    }

    private List<String> models() {
        Set<String> s = new LinkedHashSet<>();
        if (workingModel != null) s.add(workingModel);
        s.add(preferredModel);
        s.add("claude-haiku-5-5");
        s.add("claude-sonnet-5-5");
        s.add("claude-haiku-4-5");
        s.add("claude-sonnet-4-5");
        return new ArrayList<>(s);
    }

    @Override
    public String complete(String system, List<Part> parts, boolean wantJson, int maxTokens) throws AiException {
        List<Object> content = new ArrayList<>();
        for (Part p : parts) {
            if (p.isText()) {
                content.add(Json.map("type", "text", "text", p.text));
            } else if (p.mime.equals("application/pdf")) {
                content.add(Json.map("type", "document", "source", Json.map("type", "base64",
                        "media_type", p.mime, "data", Base64.getEncoder().encodeToString(p.data))));
            } else {
                content.add(Json.map("type", "image", "source", Json.map("type", "base64",
                        "media_type", p.mime, "data", Base64.getEncoder().encodeToString(p.data))));
            }
        }
        String sys = system + (wantJson ? "\n\nResponda SOMENTE com o objeto JSON pedido, sem texto antes ou depois." : "");
        AiException last = null;
        for (String model : models()) {
            String body = Json.write(Json.map(
                    "model", model,
                    "max_tokens", (double) maxTokens,
                    "system", sys,
                    "messages", List.of(Json.map("role", "user", "content", content))));
            try {
                HttpResponse<String> r = Http.post(System.getProperty("securecheck.claude.url", "https://api.anthropic.com") + "/v1/messages",
                        Map.of("Content-Type", "application/json", "x-api-key", key, "anthropic-version", "2023-06-01"),
                        body, 180);
                if (r.statusCode() == 404) {
                    last = new AiException("O modelo " + model + " não está disponível.", false);
                    continue;
                }
                if (r.statusCode() != 200) throw error(r);
                workingModel = model;
                StringBuilder sb = new StringBuilder();
                for (Object o : Json.asList(Json.asMap(Json.parse(r.body())).get("content"))) {
                    Map<String, Object> b = Json.asMap(o);
                    if ("text".equals(b.get("type"))) sb.append(Json.str(b, "text", ""));
                }
                if (sb.length() == 0) throw new AiException("A IA respondeu vazio.", false);
                return sb.toString();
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
        throw last != null ? last : new AiException("Nenhum modelo do Claude respondeu.", false);
    }

    private AiException error(HttpResponse<String> r) {
        String msg = "";
        try {
            msg = Json.str(Json.asMap(Json.asMap(Json.parse(r.body())).get("error")), "message", "");
        } catch (Exception ignored) { }
        int s = r.statusCode();
        if (s == 401) return new AiException("A chave do Claude é inválida. Confira em Ajustes > Inteligência artificial.", false);
        if (s == 403) return new AiException("A chave do Claude não tem permissão para isso.", false);
        if (s == 429) return new AiException("Limite de uso da IA atingido por agora. Espere um minutinho e tente de novo.", false);
        if (s == 529 || s >= 500) return new AiException("O serviço do Claude está sobrecarregado. Tente de novo daqui a pouco.", true);
        return new AiException("Erro do Claude (" + s + "): " + msg, false);
    }
}
