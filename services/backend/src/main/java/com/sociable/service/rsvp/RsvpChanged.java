package com.sociable.service.rsvp;

import java.util.UUID;

/** Published only for actual changes, within the RSVP transaction. */
public record RsvpChanged(UUID eventId, UUID userId, boolean going) {
}
