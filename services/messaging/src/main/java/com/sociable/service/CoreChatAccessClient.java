package com.sociable.service;

import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import java.net.HttpURLConnection;
import java.io.IOException;
import java.net.URI;
import java.util.UUID;

public class CoreChatAccessClient {
    private final RestClient client;
    private final boolean configured;

    public CoreChatAccessClient(String baseUrl, String serviceKey) {
        var base = URI.create(baseUrl);
        if (!("http".equals(base.getScheme()) || "https".equals(base.getScheme()))
                || base.getHost() == null || base.getUserInfo() != null || base.getQuery() != null || base.getFragment() != null) {
            throw new IllegalArgumentException("CORE_INTERNAL_URL must be an HTTP(S) base URL");
        }
        var requests = new SimpleClientHttpRequestFactory() {
            @Override protected void prepareConnection(HttpURLConnection connection, String method) throws IOException {
                super.prepareConnection(connection, method);
                connection.setInstanceFollowRedirects(false); // Never send a service credential to a redirected host.
            }
        };
        requests.setConnectTimeout(2000);
        requests.setReadTimeout(2000);
        this.client = RestClient.builder().baseUrl(baseUrl).requestFactory(requests)
                .defaultHeader("X-Service-Key", serviceKey).build();
        this.configured = !serviceKey.isBlank();
    }

    public boolean canAccess(UUID conversationId, UUID userId) {
        if (!configured) { return false; }
        try {
            return client.get().uri("/internal/conversations/{conversation}/members/{user}/chat-access", conversationId, userId)
                    .exchange((request, response) -> {
                        if (response.getStatusCode().value() != 200) { return false; }
                        var body = response.bodyTo(AccessResponse.class);
                        return body != null && Boolean.TRUE.equals(body.allowed());
                    });
        } catch (RestClientException exception) {
            return false;
        }
    }
    public record AccessResponse(Boolean allowed) { }
}
