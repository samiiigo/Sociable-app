package com.sociable.service;

import com.sociable.dto.SendMessageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;
import java.util.UUID;

@Service
public class MessageService {
    private final SendRateLimiter limiter;
    private final MessageWriter writer;
    public MessageService(SendRateLimiter limiter, MessageWriter writer) { this.limiter = limiter; this.writer = writer; }

    public MessageWriter.Result send(UUID conversation, UUID user, SendMessageRequest request) {
        limiter.acquire(user);
        validate(request);
        return writer.save(conversation, user, request);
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
