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
    private final UnreadService unread;

    public ConversationService(ChatAccessService access, ConversationRepository conversations, UnreadService unread) {
        this.access = access;
        this.conversations = conversations;
        this.unread = unread;
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public ConversationResponse open(UUID groupId, UUID userId) {
        if (!access.canAccessGroup(groupId, userId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Conversation access denied");
        }
        var conversation = conversations.getOrCreate(groupId);
        unread.resetOpened(userId, conversation.id());
        return conversation;
    }
}
