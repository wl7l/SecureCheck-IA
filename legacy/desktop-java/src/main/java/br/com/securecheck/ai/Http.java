package br.com.securecheck.ai;

import java.io.IOException;
import java.net.ProxySelector;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.Map;

/** Ajudante para fazer requisições HTTPS (usa o HttpClient que já vem no Java 11+). */
final class Http {

    private Http() { }

    static final HttpClient CLIENT = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(20))
            .proxy(ProxySelector.getDefault())
            .followRedirects(HttpClient.Redirect.NORMAL)
            .build();

    static HttpResponse<String> post(String url, Map<String, String> headers, String body, int timeoutSec) throws IOException, InterruptedException {
        HttpRequest.Builder b = HttpRequest.newBuilder(URI.create(url))
                .timeout(Duration.ofSeconds(timeoutSec))
                .POST(HttpRequest.BodyPublishers.ofString(body));
        for (Map.Entry<String, String> e : headers.entrySet()) b.header(e.getKey(), e.getValue());
        return CLIENT.send(b.build(), HttpResponse.BodyHandlers.ofString());
    }

    static HttpResponse<String> postBytes(String url, Map<String, String> headers, byte[] body, int timeoutSec) throws IOException, InterruptedException {
        HttpRequest.Builder b = HttpRequest.newBuilder(URI.create(url))
                .timeout(Duration.ofSeconds(timeoutSec))
                .POST(HttpRequest.BodyPublishers.ofByteArray(body));
        for (Map.Entry<String, String> e : headers.entrySet()) b.header(e.getKey(), e.getValue());
        return CLIENT.send(b.build(), HttpResponse.BodyHandlers.ofString());
    }

    static HttpResponse<String> get(String url, Map<String, String> headers, int timeoutSec) throws IOException, InterruptedException {
        HttpRequest.Builder b = HttpRequest.newBuilder(URI.create(url)).timeout(Duration.ofSeconds(timeoutSec)).GET();
        for (Map.Entry<String, String> e : headers.entrySet()) b.header(e.getKey(), e.getValue());
        return CLIENT.send(b.build(), HttpResponse.BodyHandlers.ofString());
    }
}
