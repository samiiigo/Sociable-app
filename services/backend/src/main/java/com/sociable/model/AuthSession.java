package com.sociable.model;

import com.fasterxml.jackson.databind.JsonNode;
import java.io.Serializable;
import java.time.Instant;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

public record AuthSession(
        UUID userId,
        String email,
        String accessToken,
        String refreshToken,
        Instant expiresAt
) implements Serializable {

    public boolean isExpired() {
        return !Instant.now().isBefore(expiresAt);
    }

    @Override
    public String toString() {
        return "AuthSession[redacted]";
    }
}