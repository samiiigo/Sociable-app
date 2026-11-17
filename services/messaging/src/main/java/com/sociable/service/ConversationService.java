package com.sociable.service;

import com.sociable.dto.ConversationResponse;
import com.sociable.repository.ConversationRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import java.util.UUID;

@Service
public class ConversationService {
    private final ChatAccessService access;
    private final ConversationRepository conversations;

    public ConversationService(ChatAccessService access, ConversationRepository conversations) {
        this.access = access;
        this.conversations = conversations;
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public ConversationResponse open(UUID groupId, UUID userId) {
        if (!access.canAccessGroup(groupId, userId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Conversation access denied");
        }
        return conversations.getOrCreate(groupId);
    }
}
