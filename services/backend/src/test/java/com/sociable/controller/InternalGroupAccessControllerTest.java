package com.sociable.controller;

import com.sociable.config.*;
import com.sociable.service.*;
import com.sociable.repository.GroupAccessRepository;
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

@WebMvcTest(value = InternalGroupAccessController.class, properties = "MESSAGING_SERVICE_KEY=test-service-key")
@Import({MessagingInternalSecurityConfig.class, SecurityConfig.class})
class InternalGroupAccessControllerTest {
    @Autowired MockMvc mvc;
    @MockBean GroupAccessService access;
    @MockBean AuthService auth;
    final UUID conversation = UUID.randomUUID(), member = UUID.randomUUID();
    String path() { return "/internal/groups/" + conversation + "/members/" + member + "/access-context"; }
    @Test void joinedGroupsRequiresServiceKeyAndReturnsUncachedContext() throws Exception {
        String route = "/internal/users/" + member + "/joined-groups";
        mvc.perform(get(route).with(user(member.toString()))).andExpect(status().isUnauthorized());
        when(access.joinedGroups(member)).thenReturn(java.util.List.of(new GroupAccessRepository.JoinedGroup(
                conversation, "open", java.time.OffsetDateTime.now().plusHours(1), java.time.OffsetDateTime.now())));
        mvc.perform(get(route).header("X-Service-Key", "test-service-key")).andExpect(status().isOk())
                .andExpect(header().string("Cache-Control", "no-store")).andExpect(jsonPath("$[0].groupId").value(conversation.toString()));
    }
    @Test void requiresServiceCredentialEvenForLoggedInUsers() throws Exception {
        mvc.perform(get(path())).andExpect(status().isUnauthorized());
        mvc.perform(get(path()).with(user(member.toString()))).andExpect(status().isUnauthorized());
        mvc.perform(get(path()).header("X-Service-Key", "wrong")).andExpect(status().isUnauthorized());
        mvc.perform(get(path()).header("X-Service-Key", "test-service-key", "wrong")).andExpect(status().isUnauthorized());
        verifyNoInteractions(access);
    }
    @Test void returnsCurrentDecisionWithoutCaching() throws Exception {
        when(access.findGroupAccess(conversation, member)).thenReturn(new GroupAccessRepository.Access(true, "open", null), new GroupAccessRepository.Access(false, "open", null));
        mvc.perform(get(path()).header("X-Service-Key", "test-service-key")).andExpect(status().isOk())
                .andExpect(header().string("Cache-Control", "no-store")).andExpect(jsonPath("$.member").value(true));
        mvc.perform(get(path()).header("X-Service-Key", "test-service-key")).andExpect(status().isOk())
                .andExpect(jsonPath("$.member").value(false));
    }
    @Test void databaseFailureIsNotReportedAsAllowed() throws Exception {
        when(access.findGroupAccess(conversation, member)).thenThrow(new DataAccessResourceFailureException("offline"));
        mvc.perform(get(path()).header("X-Service-Key", "test-service-key")).andExpect(status().isServiceUnavailable());
    }
    @Test void serviceKeyDoesNotAuthorizeOtherCoreEndpointsOrWrites() throws Exception {
        mvc.perform(get("/api/auth/me").header("X-Service-Key", "test-service-key")).andExpect(status().isUnauthorized());
        mvc.perform(post(path()).header("X-Service-Key", "test-service-key")).andExpect(status().isForbidden());
        mvc.perform(get("/internal/other").header("X-Service-Key", "test-service-key")).andExpect(status().isForbidden());
    }
}
