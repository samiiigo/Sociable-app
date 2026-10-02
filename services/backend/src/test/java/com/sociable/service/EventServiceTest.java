package com.sociable.service;

import com.sociable.dto.CreateEventRequest;
import com.sociable.model.Event;
import com.sociable.repository.EventRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.dao.DataRetrievalFailureException;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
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
    void getAllEvents_returnsAllEvents() {
        when(eventRepository.findAll()).thenReturn(List.of(sampleEvent(), sampleEvent()));

        List<Event> result = eventService.getAllEvents();

        assertThat(result).hasSize(2);
    }

    @Test
    void getAllEvents_returnsEmptyList_whenNoEventsExist() {
        when(eventRepository.findAll()).thenReturn(List.of());

        List<Event> result = eventService.getAllEvents();

        assertThat(result).isEmpty();
    }

    @Test
    void getAllEvents_propagatesException_whenDatabaseFails() {
        when(eventRepository.findAll()).thenThrow(new DataRetrievalFailureException("DB error"));

        assertThatThrownBy(() -> eventService.getAllEvents())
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

    @Test
    void createEvent_savesAndReturnsEvent() {
        CreateEventRequest request = new CreateEventRequest(
                "Test Event", null, null, null, null, null,
                null, null, null, OffsetDateTime.now(),
                null, null, null, null, null, null, null
        );
        Event saved = sampleEvent();
        when(eventRepository.save(any(Event.class))).thenReturn(saved);

        Event result = eventService.createEvent(request);

        assertThat(result).isNotNull();
        assertThat(result.getTitle()).isEqualTo("Test Event");
        verify(eventRepository).save(any(Event.class));
    }
}
