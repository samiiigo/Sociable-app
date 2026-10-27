package com.sociable.service;

import com.fasterxml.jackson.databind.JsonNode;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestClientResponseException;

import java.net.http.HttpClient;
import java.time.Duration;
import java.util.Map;
import java.util.function.Supplier;

@Service
public class SupabaseAuthClient {

    private final RestClient client;
    private final String confirmationUrl;

    public SupabaseAuthClient(
            @Value("${supabase.url}") String supabaseUrl,
            @Value("${supabase.publishable-key}") String publishableKey, 
            @Value("${app.auth-confirmation-url}") String confirmationUrl) {
            this.confirmationUrl = confirmationUrl;
        if (publishableKey.isBlank()) {
            throw new IllegalStateException(
                    "SUPABASE_PUBLISHABLE_KEY must be configured"
            );
        }

        HttpClient httpClient = HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(5))
                .build();

        JdkClientHttpRequestFactory requestFactory =
                new JdkClientHttpRequestFactory(httpClient);

        requestFactory.setReadTimeout(Duration.ofSeconds(10));

        this.client = RestClient.builder()
                .baseUrl(supabaseUrl.replaceAll("/+$", "") + "/auth/v1")
                .requestFactory(requestFactory)
                .defaultHeader("apikey", publishableKey)
                .build();
    }

    public JsonNode register(
        String email,
        String password,
        String firstName,
        String lastName) {

    return post(
            "/signup?redirect_to={destination}",
            Map.of(
                    "email", email,
                    "password", password,
                    "data", Map.of(
                            "first_name", firstName,
                            "last_name", lastName
                    )
            ),
            Map.of("destination", confirmationUrl)
    );
}

    public void resendVerification(String email) {
    post(
            "/resend?redirect_to={destination}",
            Map.of(
                    "type", "signup",
                    "email", email
            ),
            Map.of("destination", confirmationUrl)
    );
}

    public void confirmEmail(String tokenHash) {
    post("/verify", Map.of(
            "token_hash", tokenHash,
            "type", "signup"
    ));
}

    public JsonNode login(String email, String password) {
        return post("/token?grant_type=password", Map.of(
                "email", email,
                "password", password
        ));
    }

    public JsonNode refresh(String refreshToken) {
        return post("/token?grant_type=refresh_token", Map.of(
                "refresh_token", refreshToken
        ));
    }

    public void logout(String accessToken) {
        execute(() -> {
            client.post()
                    .uri("/logout?scope=local")
                    .headers(headers -> headers.setBearerAuth(accessToken))
                    .retrieve()
                    .toBodilessEntity();

            return null;
        });
    }

    private JsonNode post(String path, Map<String, ?> body) {
    return post(path, body, Map.of());
    }

    private JsonNode post(
            String path,
            Map<String, ?> body,
            Map<String, ?> uriVariables) {

        return execute(() -> {
            JsonNode response = client.post()
                    .uri(path, uriVariables)
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(body)
                    .retrieve()
                    .body(JsonNode.class);

            if (response == null || !response.isObject()) {
                throw new AuthProviderException(502);
            }

            return response;
        });
}

    private <T> T execute(Supplier<T> request) {
        try {
            return request.get();
        } catch (RestClientResponseException exception) {
            // Keep provider response bodies out of application errors.
            throw new AuthProviderException(
                    exception.getStatusCode().value()
            );
        } catch (RestClientException exception) {
            throw new AuthProviderException(503);
        }
    }

    public static class AuthProviderException extends RuntimeException {

        private final int statusCode;

        public AuthProviderException(int statusCode) {
            super("Supabase authentication request failed");
            this.statusCode = statusCode;
        }

        public int getStatusCode() {
            return statusCode;
        }
    }
}