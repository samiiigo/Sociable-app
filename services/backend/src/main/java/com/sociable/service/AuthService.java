package com.sociable.service;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;
import com.fasterxml.jackson.databind.JsonNode;
import com.sociable.model.AuthSession;
import java.time.DateTimeException;
import java.time.Instant;
import java.util.UUID;

@Service
public class AuthService {

    private final SupabaseAuthClient authClient;

    public AuthService(SupabaseAuthClient authClient) {
        this.authClient = authClient;
    }

    public void register(String email, String password) {
        try {
            authClient.register(email.strip(), password);
        } catch (SupabaseAuthClient.AuthProviderException exception) {
            int status = exception.getStatusCode();

            if (status == 429) {
                throw new ResponseStatusException(
                        HttpStatus.TOO_MANY_REQUESTS,
                        "Too many attempts. Please try again later."
                );
            }

            if (status == 400 || status == 422) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "Registration could not be completed."
                );
            }

            throw new ResponseStatusException(
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "Authentication is temporarily unavailable."
            );
        }
    }

    
    public AuthSession login(String email, String password) {
    Instant requestedAt = Instant.now();
    JsonNode response = requestLogin(email, password);

    String accessToken = requiredText(response, "access_token");
    String refreshToken = requiredText(response, "refresh_token");

    JsonNode user = response.path("user");
    String userId = requiredText(user, "id");
    String userEmail = requiredText(user, "email");

    JsonNode expiresIn = response.path("expires_in");

    if (!expiresIn.isIntegralNumber() ||
            !expiresIn.canConvertToLong() ||
            expiresIn.longValue() <= 0) {
        throw new ResponseStatusException(
                HttpStatus.SERVICE_UNAVAILABLE,
                "Authentication is temporarily unavailable."
        );
    }

    try {
        Instant expiresAt =
                requestedAt.plusSeconds(expiresIn.longValue());

        if (!Instant.now().isBefore(expiresAt)) {
            throw new IllegalArgumentException();
        }

        return new AuthSession(
                UUID.fromString(userId),
                userEmail,
                accessToken,
                refreshToken,
                expiresAt
        );
    } catch (IllegalArgumentException | DateTimeException |
             ArithmeticException exception) {
        throw new ResponseStatusException(
                HttpStatus.SERVICE_UNAVAILABLE,
                "Authentication is temporarily unavailable."
        );
    }
}
    
    
    private String requiredText(JsonNode response, String field) {
    JsonNode value = response.path(field);

    if (!value.isTextual() || value.asText().isBlank()) {
        throw new ResponseStatusException(
                HttpStatus.SERVICE_UNAVAILABLE,
                "Authentication is temporarily unavailable."
        );
    }

    return value.asText();
 }

    private JsonNode requestLogin(String email, String password) {
    try {
        return authClient.login(email.strip(), password);
    } catch (SupabaseAuthClient.AuthProviderException exception) {
        int status = exception.getStatusCode();

        if (status == 429) {
            throw new ResponseStatusException(
                    HttpStatus.TOO_MANY_REQUESTS,
                    "Too many attempts. Please try again later."
            );
        }

        if (status == 400 || status == 401 ||
                status == 403 || status == 422) {
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "Login could not be completed."
            );
        }

        throw new ResponseStatusException(
                HttpStatus.SERVICE_UNAVAILABLE,
                "Authentication is temporarily unavailable."
        );
    }
}

}