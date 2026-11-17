package com.sociable.service;

import com.sociable.dto.CreateEventRequest;
import com.sociable.model.Event;
import com.sociable.repository.EventRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.dao.DataRetrievalFailureException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class EventServiceTest {

    @Mock
    private EventRepository eventRepository;

    @InjectMocks
    private EventService eventService;

    private Event sampleEvent() {
        return Event.builder()
                .id(UUID.randomUUID())
                .title("Test Event")
                .startTime(OffsetDateTime.now())
                .build();
    }

    @Test
    void getEvents_returnsPageOfEvents() {
        Pageable pageable = PageRequest.of(0, 20);
        Page<Event> page = new PageImpl<>(List.of(sampleEvent(), sampleEvent()));
        when(eventRepository.findByFilters(null, null, pageable)).thenReturn(page);

        Page<Event> result = eventService.getEvents(null, null, pageable);

        assertThat(result.getContent()).hasSize(2);
    }

    @Test
    void getEvents_passesFiltersToRepository() {
        Pageable pageable = PageRequest.of(0, 20);
        Page<Event> page = new PageImpl<>(List.of(sampleEvent()));
        when(eventRepository.findByFilters("Austin", "music", pageable)).thenReturn(page);

        Page<Event> result = eventService.getEvents("Austin", "music", pageable);

        assertThat(result.getContent()).hasSize(1);
        verify(eventRepository).findByFilters("Austin", "music", pageable);
    }

    @Test
    void getEvents_propagatesException_whenDatabaseFails() {
        Pageable pageable = PageRequest.of(0, 20);
        when(eventRepository.findByFilters(any(), any(), eq(pageable)))
                .thenThrow(new DataRetrievalFailureException("DB error"));

        assertThatThrownBy(() -> eventService.getEvents(null, null, pageable))
                .isInstanceOf(DataRetrievalFailureException.class);
    }

    @Test
    void getEventById_returnsEvent_whenFound() {
        Event event = sampleEvent();
        when(eventRepository.findById(event.getId())).thenReturn(Optional.of(event));

        Optional<Event> result = eventService.getEventById(event.getId());

        assertThat(result).isPresent();
        assertThat(result.get().getTitle()).isEqualTo("Test Event");
    }

    @Test
    void getEventById_returnsEmpty_whenNotFound() {
        UUID id = UUID.randomUUID();
        when(eventRepository.findById(id)).thenReturn(Optional.empty());

        Optional<Event> result = eventService.getEventById(id);

        assertThat(result).isEmpty();
    }

    private CreateEventRequest request(String externalSourceId) {
        return new CreateEventRequest(
                "Test Event", "desc", "Venue", "San Marcos", null, null,
                null, null, null, OffsetDateTime.parse("2026-12-01T19:30:00-06:00"),
                null, null, null, "https://example.com/e", null, null, externalSourceId
        );
    }

    @Test
    void saveEvent_withoutKey_alwaysInserts() {
        when(eventRepository.save(any(Event.class))).thenAnswer(call -> call.getArgument(0));

        EventService.SaveResult result = eventService.saveEvent(request(null));

        assertThat(result.created()).isTrue();
        assertThat(result.event().getTitle()).isEqualTo("Test Event");
        assertThat(result.event().getExternalSourceId()).isNull();
        verify(eventRepository, never()).findByExternalSourceId(any());
    }

    @Test
    void saveEvent_blankKey_isTreatedAsNoKey() {
        when(eventRepository.save(any(Event.class))).thenAnswer(call -> call.getArgument(0));

        EventService.SaveResult result = eventService.saveEvent(request("  "));

        assertThat(result.created()).isTrue();
        assertThat(result.event().getExternalSourceId()).isNull();
        verify(eventRepository, never()).findByExternalSourceId(any());
    }

    @Test
    void saveEvent_newKey_insertsWithKey() {
        when(eventRepository.findByExternalSourceId("abc")).thenReturn(Optional.empty());
        when(eventRepository.saveAndFlush(any(Event.class))).thenAnswer(call -> call.getArgument(0));

        EventService.SaveResult result = eventService.saveEvent(request("abc"));

        assertThat(result.created()).isTrue();
        assertThat(result.event().getExternalSourceId()).isEqualTo("abc");
    }

    @Test
    void saveEvent_existingKey_updatesTheSameRowInsteadOfInserting() {
        UUID id = UUID.randomUUID();
        OffsetDateTime created = OffsetDateTime.parse("2026-11-01T00:00:00Z");
        Event existing = Event.builder().id(id).title("Old title").externalSourceId("abc")
                .startTime(OffsetDateTime.now()).createdAt(created).build();
        when(eventRepository.findByExternalSourceId("abc")).thenReturn(Optional.of(existing));
        when(eventRepository.save(any(Event.class))).thenAnswer(call -> call.getArgument(0));

        EventService.SaveResult result = eventService.saveEvent(request("abc"));

        assertThat(result.created()).isFalse();
        assertThat(result.event().getId()).isEqualTo(id);
        assertThat(result.event().getTitle()).isEqualTo("Test Event");
        assertThat(result.event().getDescription()).isEqualTo("desc");
        assertThat(result.event().getCreatedAt()).isEqualTo(created);
        assertThat(result.event().getUpdatedAt()).isNotNull();
        verify(eventRepository, never()).saveAndFlush(any());
    }

    @Test
    void saveEvent_lostInsertRace_updatesTheWinningRow() {
        Event winner = Event.builder().id(UUID.randomUUID()).title("Test Event").externalSourceId("abc")
                .startTime(OffsetDateTime.now()).build();
        when(eventRepository.findByExternalSourceId("abc"))
                .thenReturn(Optional.empty())
                .thenReturn(Optional.of(winner));
        when(eventRepository.saveAndFlush(any(Event.class)))
                .thenThrow(new DataIntegrityViolationException("duplicate key value violates unique constraint"));
        when(eventRepository.save(any(Event.class))).thenAnswer(call -> call.getArgument(0));

        EventService.SaveResult result = eventService.saveEvent(request("abc"));

        assertThat(result.created()).isFalse();
        assertThat(result.event().getId()).isEqualTo(winner.getId());
    }

    @Test
    void saveEvent_integrityErrorForAnotherReason_isRethrown() {
        when(eventRepository.findByExternalSourceId("abc")).thenReturn(Optional.empty());
        when(eventRepository.saveAndFlush(any(Event.class)))
                .thenThrow(new DataIntegrityViolationException("null value in column"));

        assertThatThrownBy(() -> eventService.saveEvent(request("abc")))
                .isInstanceOf(DataIntegrityViolationException.class);
    }
}
