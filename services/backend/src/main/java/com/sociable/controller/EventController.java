package com.sociable.controller;

import com.sociable.dto.CreateEventRequest;
import com.sociable.model.Event;
import com.sociable.service.EventService;
import jakarta.validation.Valid;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

@RestController
@RequestMapping("/api/events")
public class EventController {

    private final EventService eventService;

    public EventController(EventService eventService) {
        this.eventService = eventService;
    }

    @GetMapping
    public Page<Event> getEvents(
            @RequestParam(required = false) String city,
            @RequestParam(required = false) String category,
            @PageableDefault(size = 20) Pageable pageable) {
        return eventService.getEvents(city, category, pageable);
    }

    @GetMapping("/{id}")
    public ResponseEntity<Event> getEventById(@PathVariable UUID id) {
        return eventService.getEventById(id)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    @PostMapping
    public ResponseEntity<Event> createEvent(@Valid @RequestBody CreateEventRequest request) {
        Event saved = eventService.createEvent(request);
        return ResponseEntity.status(HttpStatus.CREATED).body(saved);
    }
}
