package com.sociable.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.oauth2.core.*;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.*;

import javax.crypto.spec.SecretKeySpec;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.UUID;

@Configuration(proxyBeanMethods = false)
@ConditionalOnProperty(name = "app.websocket.enabled", havingValue = "true")
public class MessagingTokenConfig {
    @Bean
    public JwtDecoder messagingJwtDecoder(@Value("${MESSAGING_TOKEN_SECRET:}") String secret) {
        byte[] key;
        try {
            key = Base64.getDecoder().decode(secret);
        } catch (IllegalArgumentException exception) {
            throw new IllegalArgumentException("MESSAGING_TOKEN_SECRET must be Base64 encoded");
        }
        if (key.length < 32) {
            throw new IllegalArgumentException("MESSAGING_TOKEN_SECRET requires at least 32 random bytes");
        }
        var decoder = NimbusJwtDecoder.withSecretKey(new SecretKeySpec(key, "HmacSHA256"))
                .macAlgorithm(MacAlgorithm.HS256).build();
        decoder.setJwtValidator(new DelegatingOAuth2TokenValidator<>(
                new JwtTimestampValidator(Duration.ZERO), new JwtIssuerValidator("sociable-core"),
                jwt -> validClaims(jwt) ? OAuth2TokenValidatorResult.success()
                        : OAuth2TokenValidatorResult.failure(new OAuth2Error("invalid_token"))));
        return decoder;
    }

    private boolean validClaims(Jwt jwt) {
        try {
            UUID.fromString(jwt.getSubject());
            Instant issued = jwt.getIssuedAt();
            Instant expires = jwt.getExpiresAt();
            return jwt.getAudience().contains("sociable-messaging")
                    && issued != null && expires != null && issued.isBefore(expires)
                    && !issued.isAfter(Instant.now())
                    && !expires.isAfter(issued.plusSeconds(300));
        } catch (RuntimeException exception) {
            return false;
        }
    }
}
