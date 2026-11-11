package com.sociable.realtime;

import ch.qos.logback.classic.Level;
import ch.qos.logback.classic.Logger;
import ch.qos.logback.classic.spi.ILoggingEvent;
import ch.qos.logback.core.read.ListAppender;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.slf4j.LoggerFactory;
import org.springframework.messaging.Message;
import org.springframework.messaging.simp.SimpMessageHeaderAccessor;
import org.springframework.messaging.simp.SimpMessageType;
import org.springframework.messaging.support.MessageBuilder;
import org.springframework.web.socket.CloseStatus;
import org.springframework.web.socket.messaging.SessionConnectedEvent;
import org.springframework.web.socket.messaging.SessionDisconnectEvent;

import static org.assertj.core.api.Assertions.assertThat;

class StompConnectionListenerTest {

    private final StompConnectionListener listener = new StompConnectionListener();
    private final Logger logger = (Logger) LoggerFactory.getLogger(StompConnectionListener.class);
    private final ListAppender<ILoggingEvent> logs = new ListAppender<>();
    private Level previousLevel;

    @BeforeEach
    void captureLogs() {
        previousLevel = logger.getLevel();
        logger.setLevel(Level.DEBUG);
        logs.start();
        logger.addAppender(logs);
    }

    @AfterEach
    void restoreLogger() {
        logger.detachAppender(logs);
        logger.setLevel(previousLevel);
        logs.stop();
    }

    @Test
    void recordsAnEstablishedAnonymousConnection() {
        var event = new SessionConnectedEvent(this, message(SimpMessageType.CONNECT_ACK, "socket-1"));

        listener.onConnected(event);

        assertThat(logs.list)
                .extracting(ILoggingEvent::getFormattedMessage)
                .containsExactly("STOMP session connected: socket-1");
    }

    @ParameterizedTest
    @ValueSource(ints = {1000, 1002, 1006})
    void recordsNormalProtocolErrorAndAbnormalDisconnects(int closeCode) {
        var event = new SessionDisconnectEvent(
                this, message(SimpMessageType.DISCONNECT, "socket-1"),
                "socket-1", new CloseStatus(closeCode));

        listener.onDisconnected(event);

        assertThat(logs.list)
                .extracting(ILoggingEvent::getFormattedMessage)
                .containsExactly("STOMP session disconnected: socket-1 (close code " + closeCode + ")");
    }

    @Test
    void toleratesRepeatedDisconnectEvents() {
        var event = new SessionDisconnectEvent(
                this, message(SimpMessageType.DISCONNECT, "socket-1"),
                "socket-1", CloseStatus.NORMAL);

        listener.onDisconnected(event);
        listener.onDisconnected(event);

        assertThat(logs.list)
                .extracting(ILoggingEvent::getFormattedMessage)
                .containsExactly(
                        "STOMP session disconnected: socket-1 (close code 1000)",
                        "STOMP session disconnected: socket-1 (close code 1000)");
    }

    private Message<byte[]> message(SimpMessageType type, String sessionId) {
        var headers = SimpMessageHeaderAccessor.create(type);
        headers.setSessionId(sessionId);
        return MessageBuilder.createMessage(new byte[0], headers.getMessageHeaders());
    }
}
