package com.sociable.service;

import com.sociable.dto.*;
import com.sociable.repository.MessageRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import java.util.UUID;

@Service
public class MessageWriter {
    public record Result(MessageResponse message, boolean created) { }
    private final MessageRepository messages;
    private final ChatAccessService access;
    public MessageWriter(MessageRepository messages, ChatAccessService access) {
        this.messages = messages;
        this.access = access;
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public Result save(UUID conversation, UUID user, SendMessageRequest request) {
        if (!access.canAccess(conversation, user)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Conversation access denied");
        }
        var inserted = messages.insert(conversation, user, request.clientMessageId(), request.body());
        if (inserted.isPresent()) {
            return new Result(inserted.get(), true);
        }
        var existing = messages.findRetry(conversation, user, request.clientMessageId());
        if (!existing.body().equals(request.body())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "clientMessageId already used for different content");
        }
        return new Result(existing, false);
    }
}
