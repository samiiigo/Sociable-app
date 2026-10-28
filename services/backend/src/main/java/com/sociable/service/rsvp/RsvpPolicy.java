package com.sociable.service.rsvp;

import com.sociable.model.Event;

import java.util.UUID;

/** Add a Spring bean implementing this interface to add an RSVP eligibility rule. */
public interface RsvpPolicy {
    void validate(Event event, UUID userId);
}
