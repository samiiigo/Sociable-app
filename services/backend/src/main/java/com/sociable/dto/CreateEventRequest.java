package com.sociable.dto;

import com.fasterxml.jackson.annotation.JsonFormat;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import java.time.LocalDate;
import java.time.OffsetDateTime;

public record CreateEventRequest(
        @NotBlank(message = "title is required") String title,
        String description,
        String venue,
        String city,
        String[] tags,
        String host,
        LocalDate eventDate,
        Double latitude,
        Double longitude,
        @NotNull(message = "startTime is required") @JsonFormat(shape = JsonFormat.Shape.STRING) OffsetDateTime startTime,
        @JsonFormat(shape = JsonFormat.Shape.STRING) OffsetDateTime endTime,
        String category,
        String imageUrl,
        String sourceLink,
        Integer attendeeCount,
        String attendees,
        String externalSourceId
) {}
