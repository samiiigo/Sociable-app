package com.sociable.service;

import com.sociable.repository.ConversationRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import java.time.Clock;
import java.time.temporal.ChronoUnit;
import java.util.Set;
import java.util.UUID;

/** Owns conversation resolution and chat expiry; core owns membership facts. */
@Service
public class ChatAccessService {
    private final ConversationRepository conversations;
    private final CoreChatAccessClient core;
    private final Clock clock;

    @Autowired
    public ChatAccessService(ConversationRepository conversations, CoreChatAccessClient core) {
        this(conversations, core, Clock.systemUTC());
    }

    ChatAccessService(ConversationRepository conversations, CoreChatAccessClient core, Clock clock) {
        this.conversations = conversations;
        this.core = core;
        this.clock = clock;
    }

    public boolean canAccess(UUID conversationId, UUID userId) {
        try {
            return conversations.findGroupId(conversationId).filter(group -> canAccessGroup(group, userId)).isPresent();
        } catch (RuntimeException exception) {
            return false;
        }
    }

    public void requireAccess(UUID conversationId, UUID userId) {
        if (!canAccess(conversationId, userId)) {
            throw new org.springframework.web.server.ResponseStatusException(
                    org.springframework.http.HttpStatus.FORBIDDEN, "Conversation access denied");
        }
    }

    /** Also supports authorizing conversation creation before a conversation exists. */
    public boolean canAccessGroup(UUID groupId, UUID userId) {
        try {
            return core.findGroupAccess(groupId, userId).filter(access -> Boolean.TRUE.equals(access.member())
                    && Set.of("open", "full", "closed").contains(access.groupStatus() == null ? "" : access.groupStatus())
                    && access.eventEnd() != null
                    && clock.instant().isBefore(access.eventEnd().toInstant().plus(24, ChronoUnit.HOURS))).isPresent();
        } catch (RuntimeException exception) {
            return false;
        }
    }
}
