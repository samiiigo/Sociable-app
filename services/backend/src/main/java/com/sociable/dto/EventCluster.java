package com.sociable.dto;

import java.util.List;
import java.util.UUID;

public record EventCluster(
        double latitude,
        double longitude,
        long eventCount,
        List<UUID> eventIds
) {
    public EventCluster(double latitude, double longitude, long eventCount) {
        this(latitude, longitude, eventCount, List.of());
    }
}
