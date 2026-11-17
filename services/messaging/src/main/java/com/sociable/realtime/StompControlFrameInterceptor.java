package com.sociable.realtime;

import org.springframework.messaging.Message;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.MessageDeliveryException;
import org.springframework.messaging.simp.SimpMessageHeaderAccessor;
import org.springframework.messaging.support.ChannelInterceptor;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.support.MessageHeaderAccessor;
import org.springframework.security.core.Authentication;
import com.sociable.service.ChatAccessService;
import java.util.UUID;
import java.util.regex.Pattern;

final class StompControlFrameInterceptor implements ChannelInterceptor {
    private static final Pattern CONVERSATION = Pattern.compile(
            "^" + Pattern.quote(ConversationTopics.PREFIX)
                    + "([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})$");
    private final ChatAccessService access;

    StompControlFrameInterceptor(ChatAccessService access) { this.access = access; }

    @Override
    public Message<?> preSend(Message<?> message, MessageChannel channel) {
        return switch (SimpMessageHeaderAccessor.getMessageType(message.getHeaders())) {
            case CONNECT, HEARTBEAT, DISCONNECT -> message;
            case SUBSCRIBE -> authorizeSubscription(message);
            case UNSUBSCRIBE -> {
                requireUser(message);
                yield message;
            }
            default -> throw new MessageDeliveryException("Client message sends are not supported");
        };
    }

    private Message<?> authorizeSubscription(Message<?> message) {
        Authentication user = requireUser(message);
        var headers = MessageHeaderAccessor.getAccessor(message, StompHeaderAccessor.class);
        String destination = headers == null ? null : headers.getDestination();
        var match = CONVERSATION.matcher(destination == null ? "" : destination);
        if (!match.matches()) { throw new MessageDeliveryException("Conversation access denied"); }
        // Broker-specific queue headers could attach this session to another subscription's queue.
        // Permit only the normal topic subscription headers; broker routing flags are server-owned.
        if (headers.toNativeHeaderMap().keySet().stream()
                .anyMatch(name -> !java.util.Set.of("id", "destination", "ack", "receipt").contains(name)
                        || headers.getNativeHeader(name).size() != 1)
                || (headers.getFirstNativeHeader("ack") != null && !"auto".equals(headers.getFirstNativeHeader("ack")))) {
            throw new MessageDeliveryException("Unsupported subscription headers");
        }
        try {
            if (access.canAccess(UUID.fromString(match.group(1)), UUID.fromString(user.getName()))) { return message; }
        } catch (RuntimeException exception) {
            // Malformed identities and core lookup errors never grant access.
        }
        throw new MessageDeliveryException("Conversation access denied");
    }

    private Authentication requireUser(Message<?> message) {
        var user = SimpMessageHeaderAccessor.getUser(message.getHeaders());
        if (user instanceof Authentication authentication && authentication.isAuthenticated()) { return authentication; }
        throw new MessageDeliveryException("Messaging authentication required");
    }
}
