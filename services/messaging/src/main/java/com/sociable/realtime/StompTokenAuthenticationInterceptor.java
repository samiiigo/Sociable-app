package com.sociable.realtime;

import org.springframework.messaging.*;
import org.springframework.messaging.simp.SimpMessageHeaderAccessor;
import org.springframework.messaging.simp.SimpMessageType;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.support.ChannelInterceptor;
import org.springframework.messaging.support.MessageHeaderAccessor;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.oauth2.jwt.JwtDecoder;

import java.util.List;

public class StompTokenAuthenticationInterceptor implements ChannelInterceptor {
    private final JwtDecoder decoder;
    private final AuthenticatedSocketRegistry sockets;

    public StompTokenAuthenticationInterceptor(JwtDecoder decoder, AuthenticatedSocketRegistry sockets) {
        this.decoder = decoder;
        this.sockets = sockets;
    }

    @Override
    public Message<?> preSend(Message<?> message, MessageChannel channel) {
        var headers = MessageHeaderAccessor.getAccessor(message, StompHeaderAccessor.class);
        String sessionId = SimpMessageHeaderAccessor.getSessionId(message.getHeaders());
        var type = SimpMessageHeaderAccessor.getMessageType(message.getHeaders());
        try {
            if (type == SimpMessageType.CONNECT) {
                if (headers == null) { throw new IllegalArgumentException(); }
                var authorization = headers.getNativeHeader("Authorization");
                headers.removeNativeHeader("Authorization"); // Strip even invalid credentials before error logging.
                if (authorization == null || authorization.size() != 1
                        || !authorization.get(0).startsWith("Bearer ")) { throw new IllegalArgumentException(); }
                var jwt = decoder.decode(authorization.get(0).substring(7));
                sockets.authenticate(sessionId, jwt.getExpiresAt(), jwt.getSubject());
                headers.setUser(UsernamePasswordAuthenticationToken.authenticated(jwt.getSubject(), null, List.of()));
            } else if (type != SimpMessageType.DISCONNECT && !sockets.isAuthenticated(sessionId)) {
                throw new IllegalArgumentException();
            }
            return message;
        } catch (RuntimeException exception) {
            // Do not attach decoder exceptions, claims, or bearer credentials to client-visible errors.
            throw new MessageDeliveryException("Messaging authentication required");
        }
    }
}
