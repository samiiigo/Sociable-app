package com.sociable.controller;

import com.sociable.service.RsvpService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;
import java.util.UUID;

@RestController
@RequiredArgsConstructor
public class RsvpCountsController {
    private final RsvpService rsvpService;

    /** Missing event IDs have zero RSVPs; no roster information is returned. */
    @GetMapping("/api/events/rsvp-counts")
    public Map<UUID, Long> getCounts() {
        return rsvpService.getCounts();
    }
}
