package com.sociable.controller;

import com.sociable.config.*;
import com.sociable.service.*;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.context.annotation.Import;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.dao.DataAccessResourceFailureException;
import java.util.UUID;
import static org.mockito.Mockito.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@WebMvcTest(value = InternalChatAccessController.class, properties = "MESSAGING_SERVICE_KEY=test-service-key")
@Import({MessagingInternalSecurityConfig.class, SecurityConfig.class})
class InternalChatAccessControllerTest {
    @Autowired MockMvc mvc;
    @MockBean ChatAccessService access;
    @MockBean AuthService auth;
    final UUID conversation = UUID.randomUUID(), member = UUID.randomUUID();
    String path() { return "/internal/conversations/" + conversation + "/members/" + member + "/chat-access"; }
    @Test void requiresServiceCredentialEvenForLoggedInUsers() throws Exception {
        mvc.perform(get(path())).andExpect(status().isUnauthorized());
        mvc.perform(get(path()).with(user(member.toString()))).andExpect(status().isUnauthorized());
        mvc.perform(get(path()).header("X-Service-Key", "wrong")).andExpect(status().isUnauthorized());
        mvc.perform(get(path()).header("X-Service-Key", "test-service-key", "wrong")).andExpect(status().isUnauthorized());
        verifyNoInteractions(access);
    }
    @Test void returnsCurrentDecisionWithoutCaching() throws Exception {
        when(access.canAccess(conversation, member)).thenReturn(true, false);
        mvc.perform(get(path()).header("X-Service-Key", "test-service-key")).andExpect(status().isOk())
                .andExpect(header().string("Cache-Control", "no-store")).andExpect(jsonPath("$.allowed").value(true));
        mvc.perform(get(path()).header("X-Service-Key", "test-service-key")).andExpect(status().isOk())
                .andExpect(jsonPath("$.allowed").value(false));
    }
    @Test void databaseFailureIsNotReportedAsAllowed() throws Exception {
        when(access.canAccess(conversation, member)).thenThrow(new DataAccessResourceFailureException("offline"));
        mvc.perform(get(path()).header("X-Service-Key", "test-service-key")).andExpect(status().isServiceUnavailable());
    }
    @Test void serviceKeyDoesNotAuthorizeOtherCoreEndpointsOrWrites() throws Exception {
        mvc.perform(get("/api/auth/me").header("X-Service-Key", "test-service-key")).andExpect(status().isUnauthorized());
        mvc.perform(post(path()).header("X-Service-Key", "test-service-key")).andExpect(status().isForbidden());
        mvc.perform(get("/internal/other").header("X-Service-Key", "test-service-key")).andExpect(status().isForbidden());
    }
}
