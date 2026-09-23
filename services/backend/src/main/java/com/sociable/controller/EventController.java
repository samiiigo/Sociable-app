package com.sociable.controller;

import com.sociable.model.Event;
import org.springframework.web.bind.annotation.*;
import java.util.List;

@RestController
@RequestMapping("/api/events")
@CrossOrigin(origins = "*")
public class EventController {

    // GET /api/events
    @GetMapping
    public List<Event> getEvents() {
        return List.of();
    }

    // GET /api/events/{id}
    @GetMapping("/{id}")
    public Event getEventById(@PathVariable String id) {
        return null;
    }
}
