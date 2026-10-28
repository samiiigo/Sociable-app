package com.sociable.controller;

import com.sociable.config.SecurityConfig;
import com.sociable.dto.EventGroupSummary;
import com.sociable.model.AuthSession;
import com.sociable.service.AuthService;
import com.sociable.service.EventGroupJoinService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import static org.mockito.Mockito.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@WebMvcTest(EventGroupJoinController.class)
@Import(SecurityConfig.class)
class EventGroupJoinControllerTest {
    @Autowired MockMvc mvc;
    @MockBean EventGroupJoinService groups;
    @MockBean AuthService authService;
    final UUID groupId = UUID.randomUUID(), userId = UUID.randomUUID();

    MockHttpSession session() {
        var session = new MockHttpSession();
        session.setAttribute(AuthSession.class.getName(), new AuthSession(userId, "test@example.com",
                "access", "refresh", Instant.now().plusSeconds(3600)));
        var context = SecurityContextHolder.createEmptyContext();
        context.setAuthentication(UsernamePasswordAuthenticationToken.authenticated(userId.toString(), null, List.of()));
        session.setAttribute(HttpSessionSecurityContextRepository.SPRING_SECURITY_CONTEXT_KEY, context);
        return session;
    }

    @Test
    void joinsAsSessionUserAndReturnsSafeSummary() throws Exception {
        when(groups.join(groupId, userId)).thenReturn(new EventGroupSummary(groupId, UUID.randomUUID(),
                "Meetup", null, 3, 2, "open", new EventGroupSummary.Membership("member")));
        mvc.perform(post("/api/groups/{id}/join", groupId).session(session()).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"user_id\":\"" + UUID.randomUUID() + "\",\"role\":\"owner\"}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.member_count").value(2))
                .andExpect(jsonPath("$.viewer_membership.role").value("member"))
                .andExpect(jsonPath("$.members").doesNotExist());
        verify(groups).join(groupId, userId);
    }

    @Test
    void requiresSessionAndCsrf() throws Exception {
        mvc.perform(post("/api/groups/{id}/join", groupId).with(csrf())).andExpect(status().isUnauthorized());
        mvc.perform(post("/api/groups/{id}/join", groupId).session(session())).andExpect(status().isForbidden());
        mvc.perform(post("/api/groups/{id}/join", groupId).session(session()).with(csrf().useInvalidToken()))
                .andExpect(status().isForbidden());
        verifyNoInteractions(groups);
    }

    @Test
    void malformedGroupIdIs400() throws Exception {
        mvc.perform(post("/api/groups/not-a-uuid/join").session(session()).with(csrf()))
                .andExpect(status().isBadRequest());
        verifyNoInteractions(groups);
    }

    @Test
    void fullGroupReturnsConflict() throws Exception {
        when(groups.join(groupId, userId)).thenThrow(new ResponseStatusException(HttpStatus.CONFLICT, "This group is full"));
        mvc.perform(post("/api/groups/{id}/join", groupId).session(session()).with(csrf()))
                .andExpect(status().isConflict()).andExpect(jsonPath("$.message").value("This group is full"));
    }

    @Test
    void doesNotEnableGroupsTabOrLeaveEndpoint() throws Exception {
        mvc.perform(get("/api/groups").session(session())).andExpect(status().isForbidden());
        mvc.perform(post("/api/groups/{id}/leave", groupId).session(session()).with(csrf()))
                .andExpect(status().isForbidden());
    }
}
