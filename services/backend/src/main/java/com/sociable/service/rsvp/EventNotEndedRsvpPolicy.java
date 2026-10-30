package com.sociable.service.rsvp;

import com.sociable.model.Event;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

import java.time.Clock;
import java.util.UUID;

@Component
public class EventNotEndedRsvpPolicy implements RsvpPolicy {
    private final Clock clock;

    public EventNotEndedRsvpPolicy() {
        this(Clock.systemUTC());
    }

    EventNotEndedRsvpPolicy(Clock clock) {
        this.clock = clock;
    }

    @Override
    public void validate(Event event, UUID userId) {
        // Without a known end time, do not guess an event's duration.
        if (event.getEndTime() != null && !event.getEndTime().toInstant().isAfter(clock.instant())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Event has ended");
        }
    }
}
