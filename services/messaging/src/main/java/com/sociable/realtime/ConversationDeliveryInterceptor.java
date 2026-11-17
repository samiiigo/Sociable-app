package com.sociable.realtime;

import com.sociable.service.CoreChatAccessClient;
import org.springframework.messaging.Message;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.simp.SimpMessageHeaderAccessor;
import org.springframework.messaging.simp.SimpMessageType;
import org.springframework.messaging.support.ChannelInterceptor;

import java.util.UUID;

/** Rechecks authoritative membership and expiry before delivering conversation data. */
final class ConversationDeliveryInterceptor implements ChannelInterceptor {
    private static final String PREFIX = "/topic/conversations/";
    private final CoreChatAccessClient access;
    private final AuthenticatedSocketRegistry sockets;

    ConversationDeliveryInterceptor(CoreChatAccessClient access, AuthenticatedSocketRegistry sockets) {
        this.access = access;
        this.sockets = sockets;
    }

    @Override
    public Message<?> preSend(Message<?> message, MessageChannel channel) {
        if (SimpMessageHeaderAccessor.getMessageType(message.getHeaders()) != SimpMessageType.MESSAGE) {
            return message;
        }
        String destination = SimpMessageHeaderAccessor.getDestination(message.getHeaders());
        if (destination == null || !destination.startsWith(PREFIX)) { return message; }
        String sessionId = SimpMessageHeaderAccessor.getSessionId(message.getHeaders());
        String userId = sockets.userId(sessionId);
        try {
            if (sockets.isAuthenticated(sessionId) && userId != null
                    && access.canAccess(UUID.fromString(destination.substring(PREFIX.length())),
                            UUID.fromString(userId))) {
                return message;
            }
        } catch (RuntimeException exception) {
            // Missing identity, malformed destinations, and core failures never grant access.
        }
        if (sessionId != null) { sockets.revoke(sessionId); }
        return null;
    }
}
