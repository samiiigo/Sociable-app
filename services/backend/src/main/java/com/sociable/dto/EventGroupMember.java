package com.sociable.dto;

import com.fasterxml.jackson.databind.PropertyNamingStrategies;
import com.fasterxml.jackson.databind.annotation.JsonNaming;

import java.time.OffsetDateTime;
import java.util.UUID;

/** Public profile fields for a roster that is visible only to current group members. */
@JsonNaming(PropertyNamingStrategies.SnakeCaseStrategy.class)
public record EventGroupMember(
        UUID userId,
        String username,
        String firstName,
        String lastName,
        String avatarUrl,
        String role,
        OffsetDateTime joinedAt) {
}
