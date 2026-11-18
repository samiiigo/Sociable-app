package com.sociable.dto;

import java.util.UUID;

public record SendMessageRequest(UUID clientMessageId, String body) { }
