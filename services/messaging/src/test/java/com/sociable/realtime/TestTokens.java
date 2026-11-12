package com.sociable.realtime;

import com.nimbusds.jose.jwk.source.ImmutableSecret;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.*;

import java.time.Instant;
import java.util.Base64;
import java.util.List;

final class TestTokens {
    static final String SECRET = Base64.getEncoder().encodeToString("test-only-32-byte-token-secret!!!".getBytes(java.nio.charset.StandardCharsets.UTF_8));
    static final String USER = "0c50db67-9c1d-4d39-a49b-9e11cc551111";
    static final String OTHER_USER = "0c50db67-9c1d-4d39-a49b-9e11cc552222";

    static String token(String user) { return token(user, Instant.now().plusSeconds(300)); }

    static String token(String user, Instant expiration) {
        var claims = JwtClaimsSet.builder().issuer("sociable-core").audience(List.of("sociable-messaging"))
                .subject(user).issuedAt(expiration.minusSeconds(300)).expiresAt(expiration).build();
        return new NimbusJwtEncoder(new ImmutableSecret<>(Base64.getDecoder().decode(SECRET)))
                .encode(JwtEncoderParameters.from(JwsHeader.with(MacAlgorithm.HS256).build(), claims)).getTokenValue();
    }
}
