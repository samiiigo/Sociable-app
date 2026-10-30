package com.sociable.dto;

import java.time.OffsetDateTime;
import java.util.UUID;

/** Only public profile fields needed by the Going list. */
public record RsvpAttendee(
        UUID userId, String username, String firstName, String lastName,
        String avatarUrl, OffsetDateTime createdAt) {
}
