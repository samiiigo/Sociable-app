package com.sociable.dto;

import java.util.List;

public record MessageHistoryResponse(List<MessageResponse> messages, String nextCursor, boolean hasMore) { }
