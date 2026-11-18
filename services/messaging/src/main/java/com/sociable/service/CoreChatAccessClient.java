package com.sociable.service;

import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import java.net.HttpURLConnection;
import java.io.IOException;
import java.net.URI;
import java.util.UUID;
import java.time.OffsetDateTime;
import java.util.Optional;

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

    public Optional<AccessResponse> findGroupAccess(UUID groupId, UUID userId) {
        if (!configured) { return Optional.empty(); }
        try {
            return client.get().uri("/internal/groups/{group}/members/{user}/access-context", groupId, userId)
                    .exchange((request, response) -> {
                        if (response.getStatusCode().value() != 200) { return Optional.empty(); }
                        var body = response.bodyTo(AccessResponse.class);
                        return Optional.ofNullable(body);
                    });
        } catch (RestClientException exception) {
            return Optional.empty();
        }
    }
    public record AccessResponse(Boolean member, String groupStatus, OffsetDateTime eventEnd) { }
    public record JoinedGroup(UUID groupId, String groupStatus, OffsetDateTime eventEnd, OffsetDateTime joinedAt) { }
    public Optional<java.util.List<JoinedGroup>> joinedGroups(UUID userId) {
        if (!configured) { return Optional.empty(); }
        try {
            return client.get().uri("/internal/users/{user}/joined-groups", userId).exchange((request, response) -> {
                if (response.getStatusCode().value() != 200) { return Optional.empty(); }
                return Optional.ofNullable(response.bodyTo(new org.springframework.core.ParameterizedTypeReference<java.util.List<JoinedGroup>>() { }));
            });
        } catch (RestClientException exception) { return Optional.empty(); }
    }
}
