package com.sociable.service;

import com.nimbusds.jose.jwk.source.ImmutableSecret;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.*;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.time.Clock;
import java.time.Instant;
import java.util.Base64;
import java.util.List;
import java.util.UUID;

@Service
public class MessagingTokenService {
    public static final String ISSUER = "sociable-core";
    public static final String AUDIENCE = "sociable-messaging";
    private final JwtEncoder encoder;
    private final Clock clock;

    @Autowired
    public MessagingTokenService(@Value("${MESSAGING_TOKEN_SECRET:}") String secret) {
        this(secret, Clock.systemUTC());
    }

    MessagingTokenService(String secret, Clock clock) {
        this.clock = clock;
        if (secret.isBlank()) {
            encoder = null; // Existing core functionality can run before messaging is configured.
        } else {
            byte[] key;
            try {
                key = Base64.getDecoder().decode(secret);
            } catch (IllegalArgumentException exception) {
                throw new IllegalArgumentException("MESSAGING_TOKEN_SECRET must be Base64 encoded");
            }
            if (key.length < 32) {
                throw new IllegalArgumentException("MESSAGING_TOKEN_SECRET requires at least 32 random bytes");
            }
            encoder = new NimbusJwtEncoder(new ImmutableSecret<>(key));
        }
    }

    public TokenResponse issue(UUID userId) {
        if (encoder == null) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Messaging authentication is not configured");
        }
        Instant now = clock.instant();
        Instant expiresAt = now.plusSeconds(300);
        var claims = JwtClaimsSet.builder().issuer(ISSUER).audience(List.of(AUDIENCE))
                .subject(userId.toString()).issuedAt(now).expiresAt(expiresAt)
                .id(UUID.randomUUID().toString()).build();
        String token = encoder.encode(JwtEncoderParameters.from(
                JwsHeader.with(MacAlgorithm.HS256).build(), claims)).getTokenValue();
        return new TokenResponse(token, expiresAt);
    }

    public record TokenResponse(String token, Instant expiresAt) {
        @Override public String toString() { return "TokenResponse[redacted]"; }
    }
}
