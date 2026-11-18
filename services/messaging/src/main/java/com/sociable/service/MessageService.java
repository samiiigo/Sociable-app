package com.sociable.service;

import com.sociable.dto.*;
import com.sociable.repository.MessageRepository;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;
import java.util.*;
import java.time.OffsetDateTime;
import java.nio.charset.StandardCharsets;

@Service
public class MessageService {
    private final SendRateLimiter limiter;
    private final MessageWriter writer;
    private final MessageRepository messages;
    private final ChatAccessService access;
    public MessageService(SendRateLimiter limiter, MessageWriter writer, MessageRepository messages, ChatAccessService access) {
        this.limiter = limiter; this.writer = writer; this.messages = messages; this.access = access;
    }

    public MessageWriter.Result send(UUID conversation, UUID user, SendMessageRequest request) {
        limiter.acquire(user);
        validate(request);
        return writer.save(conversation, user, request);
    }

    @Transactional(readOnly = true)
    public MessageHistoryResponse history(UUID conversation, UUID user, int limit, String before) {
        if (limit < 1 || limit > 100) { throw badCursorOrLimit(); }
        Cursor cursor = before == null ? null : Cursor.decode(before, conversation);
        access.requireAccess(conversation, user);
        var rows = messages.history(conversation, cursor == null ? null : cursor.time(),
                cursor == null ? null : cursor.id(), limit + 1);
        boolean hasMore = rows.size() > limit;
        var page = new ArrayList<>(rows.subList(0, Math.min(limit, rows.size())));
        String next = hasMore ? Cursor.encode(conversation, page.get(page.size() - 1)) : null;
        Collections.reverse(page);
        return new MessageHistoryResponse(List.copyOf(page), next, hasMore);
    }

    private static ResponseStatusException badCursorOrLimit() {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid history cursor or limit (1-100 required)");
    }

    private record Cursor(OffsetDateTime time, UUID id) {
        static String encode(UUID conversation, MessageResponse message) {
            String value = "1|" + conversation + "|" + message.createdAt() + "|" + message.id();
            return Base64.getUrlEncoder().withoutPadding().encodeToString(value.getBytes(StandardCharsets.UTF_8));
        }

        static Cursor decode(String value, UUID conversation) {
            try {
                if (value.isEmpty() || value.length() > 256) { throw badCursorOrLimit(); }
                String[] parts = new String(Base64.getUrlDecoder().decode(value), StandardCharsets.UTF_8).split("\\|", -1);
                if (parts.length != 4 || !"1".equals(parts[0]) || !conversation.equals(UUID.fromString(parts[1]))) {
                    throw badCursorOrLimit();
                }
                var time = OffsetDateTime.parse(parts[2]);
                if (time.getYear() < 1 || time.getYear() > 9999) { throw badCursorOrLimit(); }
                return new Cursor(time, UUID.fromString(parts[3]));
            } catch (RuntimeException exception) { throw badCursorOrLimit(); }
        }
    }

    static void validate(SendMessageRequest request) {
        if (request == null || request.clientMessageId() == null || request.body() == null
                || request.body().codePointCount(0, request.body().length()) > 2000
                || request.body().codePoints().anyMatch(c -> c == 0 || (c >= 0xD800 && c <= 0xDFFF))
                || request.body().codePoints().allMatch(c -> Character.isWhitespace(c) || Character.isSpaceChar(c))) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "clientMessageId and a nonblank body of at most 2000 Unicode characters are required");
        }
    }
}
