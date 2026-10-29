package com.sociable.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.OffsetDateTime;
import java.util.UUID;

/** Read mapping for the existing table; inserts use its database defaults. */
@Entity
@Table(name = "event_rsvps", schema = "public")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class EventRsvp {
    @Id
    private UUID id;

    @Column(name = "event_id", nullable = false)
    private UUID eventId;

    @Column(name = "user_id", nullable = false)
    private UUID userId;

    @Column(name = "created_at", nullable = false)
    private OffsetDateTime createdAt;

    /** Null when the user is Going but not in a group. */
    @Column(name = "group_id")
    private UUID groupId;

    @Column(name = "group_role")
    private String groupRole;

    @Column(name = "group_joined_at")
    private OffsetDateTime groupJoinedAt;
}
