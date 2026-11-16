package com.sociable.controller;

import com.sociable.config.IngestKeyFilter;
import com.sociable.config.SecurityConfig;
import com.sociable.dto.EventCluster;
import com.sociable.model.Event;
import com.sociable.service.AuthService;
import com.sociable.service.EventService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.context.annotation.Import;
import org.springframework.dao.DataRetrievalFailureException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.CannotCreateTransactionException;
import com.sociable.service.AuthService;
import com.sociable.model.AuthSession;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;

import java.time.Instant;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.mockito.Mockito.verifyNoInteractions;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.mockito.ArgumentCaptor;
import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyDouble;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.Mockito.when;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.times;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@WebMvcTest(controllers = EventController.class, properties = "app.ingest-api-key=" + EventControllerTest.INGEST_KEY)
@Import(SecurityConfig.class)
class EventControllerTest {

    static final String INGEST_KEY = "test-ingest-key";

    private static final String VALID_BODY = """
            {
              "title": "Test Event",
              "startTime": "2026-10-01T10:00:00Z"
            }
            """;

    @Autowired
    private MockMvc mockMvc;

    @MockBean
    private EventService eventService;
    @MockBean
    private AuthService authService;

    private MockHttpSession signedInSession() {
    UUID userId = UUID.randomUUID();

    AuthSession authSession = new AuthSession(
            userId,
            "test@example.com",
            "test-access-token",
            "test-refresh-token",
            Instant.now().plusSeconds(3600)
    );

    var authentication =
            UsernamePasswordAuthenticationToken.authenticated(
                    userId.toString(),
                    null,
                    List.of()
            );

    var context = SecurityContextHolder.createEmptyContext();
    context.setAuthentication(authentication);

    MockHttpSession session = new MockHttpSession();

    session.setAttribute(
            AuthSession.class.getName(),
            authSession
    );

    session.setAttribute(
            HttpSessionSecurityContextRepository.SPRING_SECURITY_CONTEXT_KEY,
            context
    );

    return session;
}

    private Event sampleEvent() {
        return Event.builder()
                .id(UUID.randomUUID())
                .title("Test Event")
                .startTime(OffsetDateTime.now())
                .build();
    }

    // GET /api/events

    @Test
    void getEvents_returns200WithEvents() throws Exception {
        Page<Event> page = new PageImpl<>(List.of(sampleEvent()));
        when(eventService.getEvents(any(), any(), any(Pageable.class))).thenReturn(page);

        mockMvc.perform(get("/api/events")
                .session(signedInSession())
    )
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content.length()").value(1))
                .andExpect(jsonPath("$.totalElements").value(1));
    }

    @Test
    void getEvents_returns200WithEmptyPage_whenNoEventsExist() throws Exception {
        Page<Event> page = new PageImpl<>(List.of());
        when(eventService.getEvents(any(), any(), any(Pageable.class))).thenReturn(page);

        mockMvc.perform(get("/api/events")
                .session(signedInSession())
    )
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content.length()").value(0))
                .andExpect(jsonPath("$.totalElements").value(0));
    }

    @Test
    void getEvents_returns503_whenDatabaseFails() throws Exception {
        when(eventService.getEvents(any(), any(), any(Pageable.class)))
                .thenThrow(new DataRetrievalFailureException("DB error"));

        mockMvc.perform(get("/api/events")
                .session(signedInSession())
    )
                .andExpect(status().isServiceUnavailable())
                .andExpect(jsonPath("$.status").value(503));
    }

    @Test
    void getEvents_returns503_whenDatabaseConnectionFails() throws Exception {
        when(eventService.getEvents(any(), any(), any(Pageable.class)))
                .thenThrow(new CannotCreateTransactionException("Connection refused"));

        mockMvc.perform(get("/api/events")
                .session(signedInSession())
    )
                .andExpect(status().isServiceUnavailable())
                .andExpect(jsonPath("$.status").value(503));
    }

    // GET /api/events/{id}

    @Test
    void getEventById_returns200_whenFound() throws Exception {
        Event event = sampleEvent();
        when(eventService.getEventById(event.getId())).thenReturn(Optional.of(event));

        mockMvc.perform(get("/api/events/{id}", event.getId())
                .session(signedInSession())
    )
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.title").value("Test Event"));
    }

    @Test
    void getEventById_returns404_whenNotFound() throws Exception {
        UUID id = UUID.randomUUID();
        when(eventService.getEventById(id)).thenReturn(Optional.empty());

        mockMvc.perform(get("/api/events/{id}", id)
                .session(signedInSession())
    )
                .andExpect(status().isNotFound());
    }

    @Test
    void getEventById_returns400_whenIdIsNotValidUUID() throws Exception {
        mockMvc.perform(get("/api/events/not-a-uuid")
                .session(signedInSession())
    )
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400));
    }

    // POST /api/events (scraper ingestion, X-Ingest-Key)

    @Test
    void createEvent_returns201_whenKeyIsValidAndEventIsNew() throws Exception {
        when(eventService.saveEvent(any())).thenReturn(new EventService.SaveResult(sampleEvent(), true));

        mockMvc.perform(post("/api/events")
                        .header(IngestKeyFilter.HEADER, INGEST_KEY)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(VALID_BODY))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.title").value("Test Event"));
    }

    @Test
    void createEvent_returns200_whenEventAlreadyExists() throws Exception {
        when(eventService.saveEvent(any())).thenReturn(new EventService.SaveResult(sampleEvent(), false));

        mockMvc.perform(post("/api/events")
                        .header(IngestKeyFilter.HEADER, INGEST_KEY)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(VALID_BODY))
                .andExpect(status().isOk());
    }

    @Test
    void createEvent_needsNoCsrfOrSession_withValidKey() throws Exception {
        when(eventService.saveEvent(any())).thenReturn(new EventService.SaveResult(sampleEvent(), true));

        // Exactly what the parser sends: no cookie, no CSRF token.
        mockMvc.perform(post("/api/events")
                        .header(IngestKeyFilter.HEADER, INGEST_KEY)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(VALID_BODY))
                .andExpect(status().isCreated());
    }

    @Test
    void createEvent_returns401_whenKeyIsMissing() throws Exception {
        mockMvc.perform(post("/api/events")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(VALID_BODY))
                .andExpect(status().isUnauthorized());

        verifyNoInteractions(eventService);
    }

    @Test
    void createEvent_returns401_whenKeyIsWrong() throws Exception {
        mockMvc.perform(post("/api/events")
                        .header(IngestKeyFilter.HEADER, "not-the-key")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(VALID_BODY))
                .andExpect(status().isUnauthorized());

        verifyNoInteractions(eventService);
    }

    @Test
    void createEvent_returns401_forAnonymousCallerWithCsrf() throws Exception {
        // Used to be allowed: anyone could create events with only a CSRF token.
        mockMvc.perform(post("/api/events")
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(VALID_BODY))
                .andExpect(status().isUnauthorized());

        verifyNoInteractions(eventService);
    }

    @Test
    void createEvent_returns403_forSignedInUserWithoutKey() throws Exception {
        mockMvc.perform(post("/api/events")
                        .session(signedInSession())
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(VALID_BODY))
                .andExpect(status().isForbidden());

        verifyNoInteractions(eventService);
    }

    @Test
    void createEvent_returns400_whenTitleIsMissing() throws Exception {
        mockMvc.perform(post("/api/events")
                        .header(IngestKeyFilter.HEADER, INGEST_KEY)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "startTime": "2026-10-01T10:00:00Z"
                                }
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.message").value("title: title is required"));
    }

    @Test
    void createEvent_returns400_whenStartTimeIsMissing() throws Exception {
        mockMvc.perform(post("/api/events")
                        .header(IngestKeyFilter.HEADER, INGEST_KEY)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "title": "Test Event"
                                }
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.message").value("startTime: startTime is required"));
    }

    @Test
    void createEvent_returns400_whenBodyIsMalformed() throws Exception {
        mockMvc.perform(post("/api/events")
                        .header(IngestKeyFilter.HEADER, INGEST_KEY)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{broken"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400));
    }

    @Test
    void getEvents_isPublic() throws Exception {
        when(eventService.getEvents(any(), any(), any(Pageable.class)))
                .thenReturn(new PageImpl<>(List.of(sampleEvent())));

        mockMvc.perform(get("/api/events"))
                .andExpect(status().isOk());
    }

    @Test
    void getEvents_filtersToViewport() throws Exception {
        when(eventService.getEvents(
                any(), any(), anyDouble(), anyDouble(), anyDouble(), anyDouble(), any(Pageable.class)))
                .thenReturn(new PageImpl<>(List.of(sampleEvent())));

        mockMvc.perform(get("/api/events")
                        .param("minLatitude", "29.5")
                        .param("minLongitude", "-98.5")
                        .param("maxLatitude", "30.0")
                        .param("maxLongitude", "-98.0"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content.length()").value(1));
    }

    @Test
    void getEvents_rejectsPartialViewport() throws Exception {
        mockMvc.perform(get("/api/events")
                        .param("minLatitude", "29.5"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void getEvents_capsRequestedPageSize() throws Exception {
        when(eventService.getEvents(any(), any(), any(Pageable.class)))
                .thenReturn(new PageImpl<>(List.of()));

        mockMvc.perform(get("/api/events")
                        .param("size", "1000"))
                .andExpect(status().isOk());

        verify(eventService).getEvents(
                any(),
                any(),
                argThat(pageable -> pageable.getPageSize() == 100));
    }

    @Test
    void getEventClusters_returnsClusters() throws Exception {
        when(eventService.getEventClusters(
                any(), any(), anyDouble(), anyDouble(), anyDouble(), anyDouble(),
                org.mockito.ArgumentMatchers.anyInt(), any(Pageable.class)))
                .thenReturn(List.of(new EventCluster(29.72, -98.32, 18)));

        mockMvc.perform(get("/api/events/clusters")
                        .param("minLatitude", "29.5")
                        .param("minLongitude", "-98.5")
                        .param("maxLatitude", "30.0")
                        .param("maxLongitude", "-98.0")
                        .param("zoom", "10"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].eventCount").value(18));
    }

    @Test
    void getEventClusters_rejectsInvalidZoom() throws Exception {
        mockMvc.perform(get("/api/events/clusters")
                        .param("minLatitude", "29.5")
                        .param("minLongitude", "-98.5")
                        .param("maxLatitude", "30.0")
                        .param("maxLongitude", "-98.0")
                        .param("zoom", "23"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void getEventClusters_returns400_whenZoomMissing() throws Exception {
        mockMvc.perform(get("/api/events/clusters")
                        .param("minLatitude", "29.5")
                        .param("minLongitude", "-98.5")
                        .param("maxLatitude", "30.0")
                        .param("maxLongitude", "-98.0"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.message").value("Missing required parameter 'zoom'"));
    }

    @Test
    void getEvents_rejectsLatitudeOutOfRange() throws Exception {
        mockMvc.perform(get("/api/events")
                        .param("minLatitude", "-91")
                        .param("minLongitude", "-98.5")
                        .param("maxLatitude", "30.0")
                        .param("maxLongitude", "-98.0"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void getEvents_rejectsReversedLatitudeBounds() throws Exception {
        mockMvc.perform(get("/api/events")
                        .param("minLatitude", "35")
                        .param("minLongitude", "-98.5")
                        .param("maxLatitude", "30")
                        .param("maxLongitude", "-98.0"))
                .andExpect(status().isBadRequest());

        // Invalid bounds must be rejected before the service (and DB) are touched.
        verifyNoInteractions(eventService);
    }

    @Test
    void getEvents_rejectsMaxLatitudeOutOfRange() throws Exception {
        mockMvc.perform(get("/api/events")
                        .param("minLatitude", "29.5")
                        .param("minLongitude", "-98.5")
                        .param("maxLatitude", "91")
                        .param("maxLongitude", "-98.0"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void getEvents_rejectsMaxLongitudeOutOfRange() throws Exception {
        mockMvc.perform(get("/api/events")
                        .param("minLatitude", "29.5")
                        .param("minLongitude", "-98.5")
                        .param("maxLatitude", "30.0")
                        .param("maxLongitude", "181"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void getEvents_rejectsMinLongitudeOutOfRange() throws Exception {
        mockMvc.perform(get("/api/events")
                        .param("minLatitude", "29.5")
                        .param("minLongitude", "-181")
                        .param("maxLatitude", "30.0")
                        .param("maxLongitude", "-98.0"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void getEventClusters_passesBoundaryZoomLevelsToService() throws Exception {
        when(eventService.getEventClusters(
                any(), any(), anyDouble(), anyDouble(), anyDouble(), anyDouble(),
                anyInt(), any(Pageable.class)))
                .thenReturn(List.of());

        for (String zoom : List.of("0", "22")) {
            mockMvc.perform(get("/api/events/clusters")
                            .param("minLatitude", "29.5")
                            .param("minLongitude", "-98.5")
                            .param("maxLatitude", "30.0")
                            .param("maxLongitude", "-98.0")
                            .param("zoom", zoom))
                    .andExpect(status().isOk());
        }

        // The boundary zoom values must reach the service unchanged.
        ArgumentCaptor<Integer> zoom = ArgumentCaptor.forClass(Integer.class);
        verify(eventService, times(2)).getEventClusters(
                any(), any(), anyDouble(), anyDouble(), anyDouble(), anyDouble(),
                zoom.capture(), any(Pageable.class));
        assertThat(zoom.getAllValues()).containsExactly(0, 22);
    }

    @Test
    void getEventClusters_rejectsNegativeZoom() throws Exception {
        mockMvc.perform(get("/api/events/clusters")
                        .param("minLatitude", "29.5")
                        .param("minLongitude", "-98.5")
                        .param("maxLatitude", "30.0")
                        .param("maxLongitude", "-98.0")
                        .param("zoom", "-1"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void createEvent_isPublicWithValidCsrf() throws Exception {
        when(eventService.saveEvent(any())).thenReturn(new EventService.SaveResult(sampleEvent(), true));

        mockMvc.perform(post("/api/events")
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                "title": "Test Event",
                                "startTime": "2026-10-01T10:00:00Z"
                                }
                                """))
                .andExpect(status().isCreated());
    }

    @Test
    void createEvent_returns403_whenCsrfIsMissing() throws Exception {
        mockMvc.perform(post("/api/events")
                        .session(signedInSession())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                "title": "Test Event",
                                "startTime": "2026-10-01T10:00:00Z"
                                }
                                """))
                .andExpect(status().isForbidden());

        verifyNoInteractions(eventService);
    }
}
