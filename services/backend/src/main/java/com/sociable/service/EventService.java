package com.sociable.service;

import com.sociable.model.Event;
import com.sociable.repository.EventRepository;
import org.springframework.stereotype.Service;
import com.sociable.repository.EventIngestionRepository;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Service
public class EventService {

    private final EventRepository eventRepository;
    private final EventIngestionRepository ingestionRepository;

    public EventService(EventRepository eventRepository,  EventIngestionRepository ingestionRepository) {
        this.eventRepository = eventRepository;
        this.ingestionRepository = ingestionRepository;

    }

    public List<Event> getAllEvents() {
        return eventRepository.findAll();
    }

    public Optional<Event> getEventById(UUID id) {
        return eventRepository.findById(id);
    }

    @Transactional
public Event createEvent(Event event) {
    if (event.getExternalSourceId() == null
            || event.getExternalSourceId().isBlank()) {
        throw new ResponseStatusException(
            HttpStatus.BAD_REQUEST, "externalSourceId is required"
        );
    }

    if (event.getTitle() == null || event.getTitle().isBlank()) {
        throw new ResponseStatusException(
            HttpStatus.BAD_REQUEST, "title is required"
        );
    }

    if (event.getStartTime() == null) {
        throw new ResponseStatusException(
            HttpStatus.BAD_REQUEST, "startTime is required"
        );
    }

    UUID id = ingestionRepository.upsert(event);

    return eventRepository.findById(id)
        .orElseThrow(() ->
            new IllegalStateException("Saved event could not be found")
        );
}
}
