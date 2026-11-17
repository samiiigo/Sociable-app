package com.sociable.dto;

import java.time.OffsetDateTime;
import java.util.UUID;

public record ConversationResponse(UUID id, UUID groupId, OffsetDateTime createdAt) { }
