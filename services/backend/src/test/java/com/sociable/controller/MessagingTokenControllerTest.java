package com.sociable.controller;

import com.sociable.config.SecurityConfig;
import com.sociable.model.AuthSession;
import com.sociable.service.AuthService;
import com.sociable.service.MessagingTokenService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.context.annotation.Import;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.test.web.servlet.MockMvc;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import javax.crypto.spec.SecretKeySpec;
import java.util.Base64;
import java.util.List;
import java.util.UUID;
import java.time.Instant;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@WebMvcTest(value = MessagingTokenController.class, properties = "MESSAGING_TOKEN_SECRET=MDEyMzQ1Njc4OWFiY2RlZjAxMjM0NTY3ODlhYmNkZWY=")
@Import({SecurityConfig.class, MessagingTokenService.class})
class MessagingTokenControllerTest {
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @MockBean AuthService authService;
    static final UUID USER = UUID.randomUUID();

    private MockHttpSession session(UUID authenticatedUser, UUID storedUser) {
        var session = new MockHttpSession();
        var context = SecurityContextHolder.createEmptyContext();
        context.setAuthentication(UsernamePasswordAuthenticationToken.authenticated(authenticatedUser.toString(), null, List.of()));
        session.setAttribute(HttpSessionSecurityContextRepository.SPRING_SECURITY_CONTEXT_KEY, context);
        session.setAttribute(AuthSession.class.getName(), new AuthSession(storedUser, "test@example.com", "access", "refresh", Instant.now().plusSeconds(3600)));
        return session;
    }

    @Test void rejectsAnonymousRequests() throws Exception {
        mvc.perform(post("/api/auth/messaging-token").with(csrf())).andExpect(status().isUnauthorized());
    }

    @Test void requiresCsrfEvenWhenLoggedIn() throws Exception {
        mvc.perform(post("/api/auth/messaging-token").session(session(USER, USER))).andExpect(status().isForbidden());
    }

    @Test void rejectsMismatchedSessionIdentity() throws Exception {
        mvc.perform(post("/api/auth/messaging-token").session(session(USER, UUID.randomUUID())).with(csrf()))
                .andExpect(status().isUnauthorized());
    }

    @Test void issuesSignedFiveMinuteTokenFromSessionAndDisablesCaching() throws Exception {
        var result = mvc.perform(post("/api/auth/messaging-token").session(session(USER, USER)).with(csrf())
                        .contentType("application/json").content("{\"userId\":\"attacker\"}"))
                .andExpect(status().isOk()).andExpect(header().string("Cache-Control", "no-store"))
                .andReturn();
        var body = json.readTree(result.getResponse().getContentAsString());
        var decoder = NimbusJwtDecoder.withSecretKey(new SecretKeySpec(Base64.getDecoder().decode(
                "MDEyMzQ1Njc4OWFiY2RlZjAxMjM0NTY3ODlhYmNkZWY="), "HmacSHA256")).build();
        var token = decoder.decode(body.get("token").asText());
        assertThat(token.getSubject()).isEqualTo(USER.toString());
        assertThat(token.getClaimAsString("iss")).isEqualTo("sociable-core");
        assertThat(token.getAudience()).containsExactly("sociable-messaging");
        assertThat(token.getExpiresAt().getEpochSecond() - token.getIssuedAt().getEpochSecond()).isEqualTo(300);
        assertThat(token.getClaims()).doesNotContainKeys("accessToken", "refreshToken", "sessionId");
    }
}
