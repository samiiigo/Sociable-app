package com.sociable.service;

import com.sociable.dto.CreateEventRequest;
import com.sociable.dto.EventCluster;
import com.sociable.model.Event;
import com.sociable.repository.EventRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.dao.DataRetrievalFailureException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import java.util.Collections;

import static org.assertj.core.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class EventServiceTest {

    private static final double CELL_PIXELS = 60.0;

    @Mock
    private EventRepository eventRepository;

    private EventService eventService;

    @BeforeEach
    void setUp() {
        eventService = new EventService(eventRepository, CELL_PIXELS);
    }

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
    void getEvents_passesViewportToRepository() {
        Pageable pageable = PageRequest.of(0, 20);
        Page<Event> page = new PageImpl<>(List.of(sampleEvent()));
        when(eventRepository.findByViewport(
                "Austin", "music", 29.5, -98.5, 30.0, -98.0, pageable))
                .thenReturn(page);

        Page<Event> result = eventService.getEvents(
                "Austin", "music", 29.5, -98.5, 30.0, -98.0, pageable);

        assertThat(result.getContent()).hasSize(1);
        verify(eventRepository).findByViewport(
                "Austin", "music", 29.5, -98.5, 30.0, -98.0, pageable);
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
    void getEventClusters_mapsRepositoryRows() {
        Pageable pageable = PageRequest.of(0, 100);
        when(eventRepository.findClusters(
                eq("Austin"),
                eq("music"),
                eq(29.5),
                eq(-98.5),
                eq(30.0),
                eq(-98.0),
                anyDouble(),
                eq(pageable)))
                .thenReturn(Collections.singletonList(new Object[]{29.72, -98.32, 18L}));

        List<EventCluster> result = eventService.getEventClusters(
                "Austin", "music", 29.5, -98.5, 30.0, -98.0, 10, pageable);

        assertThat(result).containsExactly(new EventCluster(29.72, -98.32, 18));
        verify(eventRepository).findClusters(
                eq("Austin"),
                eq("music"),
                eq(29.5),
                eq(-98.5),
                eq(30.0),
                eq(-98.0),
                anyDouble(),
                eq(pageable));
    }

    @Test
    void getEventClusters_derivesGridSizeFromZoom() {
        Pageable pageable = PageRequest.of(0, 100);
        when(eventRepository.findClusters(
                any(), any(), anyDouble(), anyDouble(), anyDouble(), anyDouble(),
                anyDouble(), any(Pageable.class)))
                .thenReturn(Collections.emptyList());

        eventService.getEventClusters(null, null, 29.5, -98.5, 30.0, -98.0, 10, pageable);

        // Web Mercator: (world width m) * cellPixels / (256 px * 2^zoom).
        double expected = 40075016.68557849 * CELL_PIXELS / (256.0 * Math.pow(2, 10));
        ArgumentCaptor<Double> gridSize = ArgumentCaptor.forClass(Double.class);
        verify(eventRepository).findClusters(
                any(), any(), anyDouble(), anyDouble(), anyDouble(), anyDouble(),
                gridSize.capture(), any(Pageable.class));
        assertThat(gridSize.getValue()).isCloseTo(expected, within(1e-6));
    }

    @Test
    void getEventClusters_usesSmallerGridAtHigherZoom() {
        Pageable pageable = PageRequest.of(0, 100);
        when(eventRepository.findClusters(
                any(), any(), anyDouble(), anyDouble(), anyDouble(), anyDouble(),
                anyDouble(), any(Pageable.class)))
                .thenReturn(Collections.emptyList());

        eventService.getEventClusters(null, null, 29.5, -98.5, 30.0, -98.0, 8, pageable);
        eventService.getEventClusters(null, null, 29.5, -98.5, 30.0, -98.0, 14, pageable);

        ArgumentCaptor<Double> gridSize = ArgumentCaptor.forClass(Double.class);
        verify(eventRepository, times(2)).findClusters(
                any(), any(), anyDouble(), anyDouble(), anyDouble(), anyDouble(),
                gridSize.capture(), any(Pageable.class));
        assertThat(gridSize.getAllValues().get(0))
                .isGreaterThan(gridSize.getAllValues().get(1));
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
