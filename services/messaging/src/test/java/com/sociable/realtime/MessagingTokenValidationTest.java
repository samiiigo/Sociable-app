package com.sociable.realtime;

import com.sociable.config.MessagingTokenConfig;
import com.nimbusds.jose.jwk.source.ImmutableSecret;
import org.junit.jupiter.api.Test;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.*;
import java.time.Instant;
import java.util.Base64;
import java.util.List;
import static org.assertj.core.api.Assertions.*;

class MessagingTokenValidationTest {
    private final JwtDecoder decoder = new MessagingTokenConfig().messagingJwtDecoder(TestTokens.SECRET);

    @Test void acceptsValidTokenAndDerivesUserId() {
        assertThat(decoder.decode(TestTokens.token(TestTokens.USER)).getSubject()).isEqualTo(TestTokens.USER);
    }
    @Test void rejectsExpiredAndMalformedTokens() {
        assertThatThrownBy(() -> decoder.decode(TestTokens.token(TestTokens.USER, Instant.now().minusSeconds(1))))
                .isInstanceOf(JwtException.class);
        assertThatThrownBy(() -> decoder.decode("invalid")).isInstanceOf(JwtException.class);
    }
    @Test void rejectsWrongSignature() {
        String otherKey = Base64.getEncoder().encodeToString(new byte[32]);
        var otherDecoder = new MessagingTokenConfig().messagingJwtDecoder(otherKey);
        assertThatThrownBy(() -> otherDecoder.decode(TestTokens.token(TestTokens.USER))).isInstanceOf(JwtException.class);
    }
    @Test void rejectsWrongIssuerAudienceIdentityAndLifetime() {
        var now = Instant.now();
        for (var claims : List.of(
                claims("other", "sociable-messaging", TestTokens.USER, now, now.plusSeconds(300)),
                claims("sociable-core", "other", TestTokens.USER, now, now.plusSeconds(300)),
                claims("sociable-core", "sociable-messaging", "not-a-user", now, now.plusSeconds(300)),
                claims("sociable-core", "sociable-messaging", TestTokens.USER, now, now.plusSeconds(3600)),
                claims("sociable-core", "sociable-messaging", TestTokens.USER, now, null))) {
            var encoder = new NimbusJwtEncoder(new ImmutableSecret<>(Base64.getDecoder().decode(TestTokens.SECRET)));
            var token = encoder.encode(JwtEncoderParameters.from(JwsHeader.with(MacAlgorithm.HS256).build(), claims)).getTokenValue();
            assertThatThrownBy(() -> decoder.decode(token)).isInstanceOf(JwtException.class);
        }
    }
    private JwtClaimsSet claims(String issuer, String audience, String user, Instant issued, Instant expiry) {
        var builder = JwtClaimsSet.builder().issuer(issuer).audience(List.of(audience)).subject(user).issuedAt(issued);
        if (expiry != null) { builder.expiresAt(expiry); }
        return builder.build();
    }
}
