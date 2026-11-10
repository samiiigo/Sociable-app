package com.sociable.realtime;

import org.springframework.messaging.Message;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.MessageDeliveryException;
import org.springframework.messaging.simp.SimpMessageHeaderAccessor;
import org.springframework.messaging.support.ChannelInterceptor;

final class StompControlFrameInterceptor implements ChannelInterceptor {

    @Override
    public Message<?> preSend(Message<?> message, MessageChannel channel) {
        return switch (SimpMessageHeaderAccessor.getMessageType(message.getHeaders())) {
            case CONNECT, HEARTBEAT, DISCONNECT -> message;
            default -> throw new MessageDeliveryException(message, "Only STOMP connection frames are supported");
        };
    }
}
