package com.sociable.realtime;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.event.EventListener;
import org.springframework.messaging.simp.SimpMessageHeaderAccessor;
import org.springframework.web.socket.messaging.SessionConnectedEvent;
import org.springframework.web.socket.messaging.SessionDisconnectEvent;

class StompConnectionListener {

    private static final Logger log = LoggerFactory.getLogger(StompConnectionListener.class);

    @EventListener
    void onConnected(SessionConnectedEvent event) {
        String sessionId = SimpMessageHeaderAccessor.getSessionId(event.getMessage().getHeaders());
        log.debug("STOMP session connected: {}", sessionId);
    }

    @EventListener
    void onDisconnected(SessionDisconnectEvent event) {
        log.debug("STOMP session disconnected: {} (close code {})",
                event.getSessionId(), event.getCloseStatus().getCode());
    }
}
