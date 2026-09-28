package com.sociable.model;

import com.fasterxml.jackson.annotation.JsonFormat;
import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.UUID;
import java.time.ZoneOffset;

@Entity
@Table(name = "events")
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class Event {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(nullable = false)
    private String title;

    private String description;
    private String venue;
    private String city;

    @Column(columnDefinition = "text[]")
    @JdbcTypeCode(SqlTypes.ARRAY)
    private String[] tags;

    private String host;

    @Column(name = "event_date")
    private LocalDate eventDate;

    private Double latitude;
    private Double longitude;

    @JsonFormat(shape = JsonFormat.Shape.STRING)
    @Column(name = "start_time", nullable = false)
    private OffsetDateTime startTime;

    @JsonFormat(shape = JsonFormat.Shape.STRING)
    @Column(name = "end_time")
    private OffsetDateTime endTime;

    private String category;

    @Column(name = "image_url")
    private String imageUrl;

    @Column(name = "source_link")
    private String sourceLink;

    @Column(name = "attendee_count")
    private Integer attendeeCount;

    @Column(columnDefinition = "jsonb")
    @JdbcTypeCode(SqlTypes.JSON)
    private String attendees;

    @Column(name = "external_source_id", unique = true)
    private String externalSourceId;

    @Column(name = "created_at")
    private OffsetDateTime createdAt;

    @Column(name = "updated_at")
    private OffsetDateTime updatedAt;

    @PrePersist
    protected void onCreate() {
        OffsetDateTime now = OffsetDateTime.now(ZoneOffset.UTC);
        if (createdAt == null) createdAt = now;
        if (updatedAt == null) updatedAt = now;
    }
}
