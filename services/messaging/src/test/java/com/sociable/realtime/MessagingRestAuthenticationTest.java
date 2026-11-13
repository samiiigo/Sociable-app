package com.sociable.realtime;

import com.sociable.config.MessagingSecurityConfig;
import com.nimbusds.jose.jwk.source.ImmutableSecret;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.*;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.web.bind.annotation.*;
import java.time.Instant;
import java.util.Base64;
import java.util.List;
import java.util.Map;
import static org.hamcrest.Matchers.startsWith;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@WebMvcTest(controllers = MessagingRestAuthenticationTest.TestController.class,
        properties = "app.websocket.enabled=false")
@Import({MessagingSecurityConfig.class, MessagingRestAuthenticationTest.TestController.class})
class MessagingRestAuthenticationTest {
    @Autowired MockMvc mvc;
    @DynamicPropertySource static void secret(DynamicPropertyRegistry registry) {
        registry.add("MESSAGING_TOKEN_SECRET", () -> TestTokens.SECRET);
    }

    @Test void validBearerTokenAuthenticatesRestWithWebSocketsDisabled() throws Exception {
        mvc.perform(get("/api/test-auth").header("Authorization", "Bearer " + TestTokens.token(TestTokens.USER)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.userId").value(TestTokens.USER))
                .andExpect(cookie().doesNotExist("JSESSIONID"));
    }

    @Test void bearerAuthenticatedWritesDoNotRequireSessionCsrfTokens() throws Exception {
        mvc.perform(post("/api/test-auth").header("Authorization", "Bearer " + TestTokens.token(TestTokens.USER)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.userId").value(TestTokens.USER));
    }

    @Test void missingTokensAndSessionCookiesCannotAuthenticateRest() throws Exception {
        mvc.perform(get("/api/test-auth")).andExpect(status().isUnauthorized())
                .andExpect(header().string("WWW-Authenticate", startsWith("Bearer")));
        var session = new MockHttpSession();
        var context = SecurityContextHolder.createEmptyContext();
        context.setAuthentication(UsernamePasswordAuthenticationToken.authenticated(TestTokens.USER, null, List.of()));
        session.setAttribute(HttpSessionSecurityContextRepository.SPRING_SECURITY_CONTEXT_KEY, context);
        mvc.perform(get("/api/test-auth").session(session)).andExpect(status().isUnauthorized());
    }

    @Test void tokensInQueryStringsOrFormBodiesAreNotAccepted() throws Exception {
        String token = TestTokens.token(TestTokens.USER);
        mvc.perform(get("/api/test-auth").param("access_token", token)).andExpect(status().isUnauthorized());
        mvc.perform(post("/api/test-auth").contentType("application/x-www-form-urlencoded").param("access_token", token))
                .andExpect(status().isUnauthorized());
    }

    @ParameterizedTest
    @ValueSource(strings = {"malformed", "expired", "signature", "issuer", "audience", "subject", "lifetime"})
    void invalidTokensAreRejectedByTheHttpFilter(String failure) throws Exception {
        String token;
        if (failure.equals("malformed")) {
            token = "not-a-token";
        } else {
            Instant issued = Instant.now().minusSeconds(5);
            Instant expiration = failure.equals("expired") ? issued.plusSeconds(1)
                    : issued.plusSeconds(failure.equals("lifetime") ? 3600 : 300);
            var claims = JwtClaimsSet.builder().issuer(failure.equals("issuer") ? "other" : "sociable-core")
                    .audience(List.of(failure.equals("audience") ? "other" : "sociable-messaging"))
                    .subject(failure.equals("subject") ? "not-a-uuid" : TestTokens.USER)
                    .issuedAt(issued).expiresAt(expiration).build();
            byte[] key = failure.equals("signature") ? new byte[32] : Base64.getDecoder().decode(TestTokens.SECRET);
            token = new NimbusJwtEncoder(new ImmutableSecret<>(key)).encode(JwtEncoderParameters.from(
                    JwsHeader.with(MacAlgorithm.HS256).build(), claims)).getTokenValue();
        }
        mvc.perform(get("/api/test-auth").header("Authorization", "Bearer " + token))
                .andExpect(status().isUnauthorized()).andExpect(header().string("WWW-Authenticate", startsWith("Bearer")));
    }

    @Test void frontendPreflightWorksWithoutTokenAndOtherOriginsAreRejected() throws Exception {
        mvc.perform(options("/api/test-auth").header("Origin", "http://localhost:3000")
                        .header("Access-Control-Request-Method", "POST")
                        .header("Access-Control-Request-Headers", "authorization,content-type"))
                .andExpect(status().isOk()).andExpect(header().string("Access-Control-Allow-Origin", "http://localhost:3000"));
        mvc.perform(options("/api/test-auth").header("Origin", "https://untrusted.example")
                        .header("Access-Control-Request-Method", "POST"))
                .andExpect(status().isForbidden());
    }

    // Authentication verification only; no production messaging API is introduced.
    @RestController
    static class TestController {
        @RequestMapping(value = "/api/test-auth", method = {RequestMethod.GET, RequestMethod.POST})
        Map<String, String> identity(Authentication authentication) { return Map.of("userId", authentication.getName()); }
    }
}
