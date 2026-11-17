package com.sociable.dto;

import java.time.OffsetDateTime;
import java.util.UUID;

public record MessageResponse(UUID id, UUID clientMessageId, UUID conversationId, UUID senderId,
                              String body, String messageType, OffsetDateTime createdAt) { }
