package com.sociable.controller;

import com.sociable.dto.CreateEventRequest;
import com.sociable.dto.EventCluster;
import com.sociable.model.Event;
import com.sociable.service.EventService;
import jakarta.validation.Valid;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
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
            @RequestParam(required = false) Double minLatitude,
            @RequestParam(required = false) Double minLongitude,
            @RequestParam(required = false) Double maxLatitude,
            @RequestParam(required = false) Double maxLongitude,
            @PageableDefault(size = 20) Pageable pageable) {
        boolean anyViewportParameter = minLatitude != null || minLongitude != null
                || maxLatitude != null || maxLongitude != null;
        boolean completeViewport = minLatitude != null && minLongitude != null
                && maxLatitude != null && maxLongitude != null;

        if (anyViewportParameter && !completeViewport) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "minLatitude, minLongitude, maxLatitude, and maxLongitude are required together");
        }

        if (completeViewport && (
                minLatitude < -90 || minLatitude > 90
                        || maxLatitude < -90 || maxLatitude > 90
                        || minLongitude < -180 || minLongitude > 180
                        || maxLongitude < -180 || maxLongitude > 180
                        || minLatitude > maxLatitude)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid viewport bounds");
        }

        if (completeViewport) {
            return eventService.getEvents(
                    city,
                    category,
                    minLatitude,
                    minLongitude,
                    maxLatitude,
                    maxLongitude,
                    pageable);
        }

        return eventService.getEvents(city, category, pageable);
    }

    @GetMapping("/clusters")
    public List<EventCluster> getEventClusters(
            @RequestParam(required = false) String city,
            @RequestParam(required = false) String category,
            @RequestParam double minLatitude,
            @RequestParam double minLongitude,
            @RequestParam double maxLatitude,
            @RequestParam double maxLongitude,
            @RequestParam int zoom,
            @PageableDefault(size = 100) Pageable pageable) {
        validateViewport(minLatitude, minLongitude, maxLatitude, maxLongitude);
        if (zoom < 0 || zoom > 22) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Zoom must be between 0 and 22");
        }

        return eventService.getEventClusters(
                city,
                category,
                minLatitude,
                minLongitude,
                maxLatitude,
                maxLongitude,
                zoom,
                pageable);
    }

    private void validateViewport(
            double minLatitude,
            double minLongitude,
            double maxLatitude,
            double maxLongitude) {
        if (minLatitude < -90 || minLatitude > 90
                || maxLatitude < -90 || maxLatitude > 90
                || minLongitude < -180 || minLongitude > 180
                || maxLongitude < -180 || maxLongitude > 180
                || minLatitude > maxLatitude) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid viewport bounds");
        }
    }

    @GetMapping("/{id}")
    public ResponseEntity<Event> getEventById(@PathVariable UUID id) {
        return eventService.getEventById(id)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    /** Scraper ingestion: 201 for a new event, 200 when an event with the same externalSourceId was updated. */
    @PostMapping
    public ResponseEntity<Event> createEvent(@Valid @RequestBody CreateEventRequest request) {
        EventService.SaveResult result = eventService.saveEvent(request);
        return ResponseEntity.status(result.created() ? HttpStatus.CREATED : HttpStatus.OK).body(result.event());
    }
}
