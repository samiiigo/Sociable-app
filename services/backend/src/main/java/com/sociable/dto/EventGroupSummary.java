package com.sociable.dto;

import com.fasterxml.jackson.databind.PropertyNamingStrategies;
import com.fasterxml.jackson.databind.annotation.JsonNaming;
import java.util.UUID;

/** Event-page preview: intentionally contains no member roster. */
@JsonNaming(PropertyNamingStrategies.SnakeCaseStrategy.class)
public record EventGroupSummary(UUID id, UUID eventId, String name, String description,
        int maxMembers, int memberCount, String status, Membership viewerMembership) {
    public record Membership(String role) {}
}
