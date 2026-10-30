package com.sociable.controller;

import com.sociable.dto.RsvpPage;
import com.sociable.dto.RsvpStatus;
import com.sociable.service.RsvpService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.security.Principal;
import java.util.UUID;

@RestController
@RequestMapping("/api/events/{eventId}")
@RequiredArgsConstructor
public class RsvpController {
    private final RsvpService rsvpService;

    @PostMapping("/rsvp")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void rsvp(@PathVariable UUID eventId, Principal principal) {
        rsvpService.rsvp(eventId, UUID.fromString(principal.getName()));
    }

    @DeleteMapping("/rsvp")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void cancelRsvp(@PathVariable UUID eventId, Principal principal) {
        rsvpService.cancelRsvp(eventId, UUID.fromString(principal.getName()));
    }

    @GetMapping("/rsvp")
    public RsvpStatus getStatus(@PathVariable UUID eventId, Principal principal) {
        return rsvpService.getStatus(eventId, UUID.fromString(principal.getName()));
    }

    @GetMapping("/rsvps")
    public RsvpPage getAttendees(@PathVariable UUID eventId,
                                 @RequestParam(defaultValue = "0") int page,
                                 @RequestParam(defaultValue = "20") int size) {
        return rsvpService.getAttendees(eventId, page, size);
    }
}
