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

    public void register(String email, String password, String firstName, String lastName){
        try {
            authClient.register(email.strip(), password, firstName.strip(),lastName.strip());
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


    public void confirmEmail(String tokenHash) {
    try {
        authClient.confirmEmail(tokenHash);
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
                    HttpStatus.BAD_REQUEST,
                    "This verification link is invalid or has expired."
            );
        }

        throw new ResponseStatusException(
                HttpStatus.SERVICE_UNAVAILABLE,
                "Email verification is temporarily unavailable."
        );
    }
}

    
    public AuthSession login(String email, String password) {
        Instant requestedAt = Instant.now();
        JsonNode response = requestLogin(email, password);

        return parseAuthSession(response, requestedAt);
    }

    public AuthSession refresh(AuthSession currentSession) {
    Instant requestedAt = Instant.now();
    JsonNode response;

    try {
        response = authClient.refresh(currentSession.refreshToken());
    } catch (SupabaseAuthClient.AuthProviderException exception) {
        int status = exception.getStatusCode();

        if (status == 400 || status == 401 ||
                status == 403 || status == 422) {
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "Your session has expired. Please log in again."
            );
        }

        throw new ResponseStatusException(
                HttpStatus.SERVICE_UNAVAILABLE,
                "Authentication is temporarily unavailable."
        );
    }


    AuthSession refreshedSession =
            parseAuthSession(response, requestedAt);

    if (!currentSession.userId().equals(refreshedSession.userId())) {
        throw new ResponseStatusException(
                HttpStatus.UNAUTHORIZED,
                "Your session could not be renewed. Please log in again."
        );
    }

    return refreshedSession;
}

    public boolean logout(AuthSession currentSession) {
    try {
        authClient.logout(currentSession.accessToken());
        return true;
    } catch (SupabaseAuthClient.AuthProviderException exception) {
        return false;
    }
} 

    private AuthSession parseAuthSession(
            JsonNode response,
            Instant requestedAt
    )   {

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

public void resendVerification(String email) {
    try {
        authClient.resendVerification(email.strip());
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
                    "The verification email request could not be completed."
            );
        }

        throw new ResponseStatusException(
                HttpStatus.SERVICE_UNAVAILABLE,
                "Email verification is temporarily unavailable."
        );
    }
}


}