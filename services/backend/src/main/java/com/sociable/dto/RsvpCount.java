package com.sociable.dto;

import java.util.UUID;

public record RsvpCount(UUID eventId, long total) {}
