package com.sociable.controller;

import com.sociable.config.SecurityConfig;
import com.sociable.dto.EventGroupMember;
import com.sociable.dto.EventGroupSummary;
import com.sociable.model.AuthSession;
import com.sociable.service.AuthService;
import com.sociable.service.EventGroupJoinService;
import com.sociable.service.EventGroupLifecycleService;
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
import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

import static org.mockito.Mockito.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@WebMvcTest({EventGroupJoinController.class, EventGroupLifecycleController.class})
@Import(SecurityConfig.class)
class EventGroupJoinControllerTest {
    @Autowired MockMvc mvc;
    @MockBean EventGroupJoinService joinGroups;
    @MockBean EventGroupLifecycleService lifecycleGroups;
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
        when(joinGroups.join(groupId, userId)).thenReturn(new EventGroupSummary(groupId, UUID.randomUUID(),
                "Meetup", null, 3, 2, "open", new EventGroupSummary.Membership("member")));
        mvc.perform(post("/api/groups/{id}/join", groupId).session(session()).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"user_id\":\"" + UUID.randomUUID() + "\",\"role\":\"owner\"}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.member_count").value(2))
                .andExpect(jsonPath("$.viewer_membership.role").value("member"))
                .andExpect(jsonPath("$.members").doesNotExist());
        verify(joinGroups).join(groupId, userId);
    }

    @Test
    void requiresSessionAndCsrf() throws Exception {
        mvc.perform(post("/api/groups/{id}/join", groupId).with(csrf())).andExpect(status().isUnauthorized());
        mvc.perform(post("/api/groups/{id}/join", groupId).session(session())).andExpect(status().isForbidden());
        mvc.perform(post("/api/groups/{id}/join", groupId).session(session()).with(csrf().useInvalidToken()))
                .andExpect(status().isForbidden());
        verifyNoInteractions(joinGroups);
    }

    @Test
    void malformedGroupIdIs400() throws Exception {
        mvc.perform(post("/api/groups/not-a-uuid/join").session(session()).with(csrf()))
                .andExpect(status().isBadRequest());
        verifyNoInteractions(joinGroups);
    }

    @Test
    void fullGroupReturnsConflict() throws Exception {
        when(joinGroups.join(groupId, userId)).thenThrow(new ResponseStatusException(HttpStatus.CONFLICT, "This group is full"));
        mvc.perform(post("/api/groups/{id}/join", groupId).session(session()).with(csrf()))
                .andExpect(status().isConflict()).andExpect(jsonPath("$.message").value("This group is full"));
    }

    @Test
    void enablesGroupsTabAndLeaveEndpointForSessionUser() throws Exception {
        UUID eventId = UUID.randomUUID();
        when(lifecycleGroups.mine(userId)).thenReturn(List.of(new EventGroupSummary(groupId, eventId,
                "Meetup", null, 3, 2, "open", new EventGroupSummary.Membership("member"))));

        mvc.perform(get("/api/groups").param("mine", "true").session(session()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].id").value(groupId.toString()))
                .andExpect(jsonPath("$[0].viewer_membership.role").value("member"));
        mvc.perform(post("/api/groups/{id}/leave", groupId).session(session()).with(csrf()))
                .andExpect(status().isNoContent());

        verify(lifecycleGroups).mine(userId);
        verify(lifecycleGroups).leave(groupId, userId);
    }

    @Test
    void missingOrFalseMineParameterIs400() throws Exception {
        mvc.perform(get("/api/groups").session(session()))
                .andExpect(status().isBadRequest());
        mvc.perform(get("/api/groups").param("mine", "false").session(session()))
                .andExpect(status().isBadRequest());

        verifyNoInteractions(lifecycleGroups);
    }

    @Test
    void lifecycleEndpointsRequireSessionAndLeaveRequiresCsrf() throws Exception {
        mvc.perform(get("/api/groups").param("mine", "true"))
                .andExpect(status().isUnauthorized());
        mvc.perform(get("/api/groups/{id}/members", groupId))
                .andExpect(status().isUnauthorized());
        mvc.perform(post("/api/groups/{id}/leave", groupId).with(csrf()))
                .andExpect(status().isUnauthorized());
        mvc.perform(post("/api/groups/{id}/leave", groupId).session(session()))
                .andExpect(status().isForbidden());

        verifyNoInteractions(lifecycleGroups);
    }

    @Test
    void malformedLifecycleGroupIdsAre400() throws Exception {
        mvc.perform(get("/api/groups/not-a-uuid/members").session(session()))
                .andExpect(status().isBadRequest());
        mvc.perform(post("/api/groups/not-a-uuid/leave").session(session()).with(csrf()))
                .andExpect(status().isBadRequest());

        verifyNoInteractions(lifecycleGroups);
    }

    @Test
    void returnsMembersForAValidGroup() throws Exception {
        OffsetDateTime joinedAt = OffsetDateTime.parse("2026-10-30T12:00:00Z");
        when(lifecycleGroups.members(groupId, userId)).thenReturn(List.of(
                new EventGroupMember(userId, "sam", "Sam", "Yo", null, "owner", joinedAt)));

        mvc.perform(get("/api/groups/{id}/members", groupId).session(session()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].user_id").value(userId.toString()))
                .andExpect(jsonPath("$[0].username").value("sam"))
                .andExpect(jsonPath("$[0].role").value("owner"));

        verify(lifecycleGroups).members(groupId, userId);
    }

    @Test
    void missingGroupsReturn404ForMembersAndLeave() throws Exception {
        when(lifecycleGroups.members(groupId, userId))
                .thenThrow(new ResponseStatusException(HttpStatus.NOT_FOUND, "Group not found"));
        doThrow(new ResponseStatusException(HttpStatus.NOT_FOUND, "Group not found"))
                .when(lifecycleGroups).leave(groupId, userId);

        mvc.perform(get("/api/groups/{id}/members", groupId).session(session()))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.message").value("Group not found"));
        mvc.perform(post("/api/groups/{id}/leave", groupId).session(session()).with(csrf()))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.message").value("Group not found"));
    }

    @Test
    void nonMembersReceive403ForMembersAndLeave() throws Exception {
        when(lifecycleGroups.members(groupId, userId))
                .thenThrow(new ResponseStatusException(HttpStatus.FORBIDDEN, "Not a group member"));
        doThrow(new ResponseStatusException(HttpStatus.FORBIDDEN, "Not a group member"))
                .when(lifecycleGroups).leave(groupId, userId);

        mvc.perform(get("/api/groups/{id}/members", groupId).session(session()))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.message").value("Not a group member"));
        mvc.perform(post("/api/groups/{id}/leave", groupId).session(session()).with(csrf()))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.message").value("Not a group member"));
    }
}
