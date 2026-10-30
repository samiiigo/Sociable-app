package com.sociable.controller;

import com.sociable.config.SecurityConfig;
import com.sociable.dto.CreateEventGroupRequest;
import com.sociable.dto.EventGroupSummary;
import com.sociable.model.AuthSession;
import com.sociable.service.AuthService;
import com.sociable.service.EventGroupService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.MethodSource;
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
import java.util.stream.Stream;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(EventGroupController.class)
@Import(SecurityConfig.class)
class EventGroupControllerTest {
    @Autowired MockMvc mvc;
    @MockBean EventGroupService groups;
    @MockBean AuthService authService;

    final UUID eventId = UUID.randomUUID();
    final UUID groupId = UUID.randomUUID();
    final UUID userId = UUID.randomUUID();

    @Test
    void listsGroupsForSelectedEventAsSessionUser() throws Exception {
        var first = summary(groupId, "Downtown Walkers", null);
        var second = summary(UUID.randomUUID(), "Festival Friends", "member");
        when(groups.getEventGroups(eventId, userId)).thenReturn(List.of(first, second));

        mvc.perform(get("/api/events/{eventId}/groups", eventId).session(session()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].id").value(groupId.toString()))
                .andExpect(jsonPath("$[0].event_id").value(eventId.toString()))
                .andExpect(jsonPath("$[0].name").value("Downtown Walkers"))
                .andExpect(jsonPath("$[0].viewer_membership").doesNotExist())
                .andExpect(jsonPath("$[1].viewer_membership.role").value("member"))
                .andExpect(jsonPath("$[0].members").doesNotExist());

        verify(groups).getEventGroups(eventId, userId);
    }

    @Test
    void createsGroupFromValidInputAndReturns201() throws Exception {
        var created = summary(groupId, "Lantern Crew", "owner");
        when(groups.create(eq(eventId), eq(userId), any(CreateEventGroupRequest.class)))
                .thenReturn(created);

        mvc.perform(post("/api/events/{eventId}/groups", eventId)
                        .session(session()).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"  Lantern Crew  ","description":"  Meet outside  ","max_members":6}
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").value(groupId.toString()))
                .andExpect(jsonPath("$.event_id").value(eventId.toString()))
                .andExpect(jsonPath("$.viewer_membership.role").value("owner"));

        verify(groups).create(eq(eventId), eq(userId), argThat(request ->
                request.name().equals("Lantern Crew")
                        && request.description().equals("Meet outside")
                        && request.maxMembers().intValueExact() == 6));
    }

    @ParameterizedTest
    @MethodSource("invalidCreateBodies")
    void invalidCreationInputReturns400(String body) throws Exception {
        mvc.perform(post("/api/events/{eventId}/groups", eventId)
                        .session(session()).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isBadRequest());

        verifyNoInteractions(groups);
    }

    @Test
    void missingEventReturns404ForListAndCreate() throws Exception {
        when(groups.getEventGroups(eventId, userId))
                .thenThrow(new ResponseStatusException(HttpStatus.NOT_FOUND, "Event not found"));
        when(groups.create(eq(eventId), eq(userId), any(CreateEventGroupRequest.class)))
                .thenThrow(new ResponseStatusException(HttpStatus.NOT_FOUND, "Event not found"));

        mvc.perform(get("/api/events/{eventId}/groups", eventId).session(session()))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.message").value("Event not found"));
        mvc.perform(post("/api/events/{eventId}/groups", eventId)
                        .session(session()).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(validBody()))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.message").value("Event not found"));
    }

    @Test
    void creationConflictReturns409() throws Exception {
        when(groups.create(eq(eventId), eq(userId), any(CreateEventGroupRequest.class)))
                .thenThrow(new ResponseStatusException(HttpStatus.CONFLICT,
                        "You already belong to or created a group for this event"));

        mvc.perform(post("/api/events/{eventId}/groups", eventId)
                        .session(session()).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(validBody()))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message")
                        .value("You already belong to or created a group for this event"));
    }

    @Test
    void requiresSessionAndCsrf() throws Exception {
        mvc.perform(get("/api/events/{eventId}/groups", eventId))
                .andExpect(status().isUnauthorized());
        mvc.perform(post("/api/events/{eventId}/groups", eventId)
                        .with(csrf()).contentType(MediaType.APPLICATION_JSON).content(validBody()))
                .andExpect(status().isUnauthorized());
        mvc.perform(post("/api/events/{eventId}/groups", eventId)
                        .session(session()).contentType(MediaType.APPLICATION_JSON).content(validBody()))
                .andExpect(status().isForbidden());
        mvc.perform(post("/api/events/{eventId}/groups", eventId)
                        .session(session()).with(csrf().useInvalidToken())
                        .contentType(MediaType.APPLICATION_JSON).content(validBody()))
                .andExpect(status().isForbidden());

        verifyNoInteractions(groups);
    }

    @Test
    void malformedEventIdReturns400() throws Exception {
        mvc.perform(get("/api/events/not-a-uuid/groups").session(session()))
                .andExpect(status().isBadRequest());
        mvc.perform(post("/api/events/not-a-uuid/groups")
                        .session(session()).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON).content(validBody()))
                .andExpect(status().isBadRequest());

        verifyNoInteractions(groups);
    }

    static Stream<String> invalidCreateBodies() {
        return Stream.of(
                "{\"name\":\"  \",\"description\":null,\"max_members\":6}",
                "{\"name\":\"ab\",\"description\":null,\"max_members\":6}",
                "{\"name\":\"%s\",\"description\":null,\"max_members\":6}"
                        .formatted("x".repeat(61)),
                "{\"name\":\"Valid group\",\"description\":null,\"max_members\":1}",
                "{\"name\":\"Valid group\",\"description\":null,\"max_members\":101}",
                "{\"name\":\"Valid group\",\"description\":null,\"max_members\":2.5}",
                "{\"name\":\"Valid group\",\"description\":null}",
                "{\"name\":\"Valid group\",\"description\":\"%s\",\"max_members\":6}"
                        .formatted("x".repeat(1001)),
                "{bad-json");
    }

    private MockHttpSession session() {
        var session = new MockHttpSession();
        session.setAttribute(AuthSession.class.getName(), new AuthSession(userId, "test@example.com",
                "access", "refresh", Instant.now().plusSeconds(3600)));
        var context = SecurityContextHolder.createEmptyContext();
        context.setAuthentication(UsernamePasswordAuthenticationToken.authenticated(
                userId.toString(), null, List.of()));
        session.setAttribute(HttpSessionSecurityContextRepository.SPRING_SECURITY_CONTEXT_KEY, context);
        return session;
    }

    private EventGroupSummary summary(UUID id, String name, String role) {
        return new EventGroupSummary(id, eventId, name, "Meet near the entrance", 6,
                role == null ? 1 : 2, "open",
                role == null ? null : new EventGroupSummary.Membership(role));
    }

    private String validBody() {
        return "{\"name\":\"Lantern Crew\",\"description\":\"Meet outside\",\"max_members\":6}";
    }
}
