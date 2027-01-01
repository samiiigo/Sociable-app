package com.sociable.dto;

import java.util.UUID;

public record RsvpStatus(UUID eventId, boolean going) {
}
