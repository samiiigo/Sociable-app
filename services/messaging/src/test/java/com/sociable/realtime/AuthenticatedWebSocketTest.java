package com.sociable.realtime;

import com.sociable.config.*;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.autoconfigure.EnableAutoConfiguration;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.boot.test.mock.mockito.MockBean;
import com.sociable.service.ChatAccessService;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Import;
import org.springframework.messaging.simp.config.MessageBrokerRegistry;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.messaging.simp.SimpMessageHeaderAccessor;
import org.springframework.messaging.simp.SimpMessageType;
import org.springframework.messaging.simp.broker.SimpleBrokerMessageHandler;
import org.springframework.messaging.support.MessageBuilder;
import org.springframework.messaging.simp.user.SimpUserRegistry;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.web.socket.*;
import org.springframework.web.socket.client.standard.StandardWebSocketClient;
import org.springframework.web.socket.config.annotation.EnableWebSocketMessageBroker;
import org.springframework.web.socket.handler.TextWebSocketHandler;
import java.time.Instant;
import java.util.UUID;
import java.util.concurrent.*;
import static java.util.concurrent.TimeUnit.SECONDS;
import static org.assertj.core.api.Assertions.*;
import static org.awaitility.Awaitility.await;
import static org.mockito.Mockito.*;

// Uses only a test-local broker so the real transport/authentication boundary is tested without Docker.
@SpringBootTest(classes = AuthenticatedWebSocketTest.TestApp.class,
        webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = {"app.websocket.enabled=true", "app.broker.username=test", "app.broker.password=test"})
class AuthenticatedWebSocketTest {
    @LocalServerPort int port;
    @Autowired SimpUserRegistry users;
    @MockBean ChatAccessService access;
    @Autowired SimpleBrokerMessageHandler broker;
    @Autowired SimpMessagingTemplate publisher;
    @DynamicPropertySource static void secret(DynamicPropertyRegistry registry) {
        registry.add("MESSAGING_TOKEN_SECRET", () -> TestTokens.SECRET);
        registry.add("spring.datasource.url", () -> "jdbc:h2:mem:authenticated-ws;DB_CLOSE_DELAY=-1");
        registry.add("spring.datasource.driver-class-name", () -> "org.h2.Driver");
        registry.add("spring.datasource.username", () -> "sa");
        registry.add("spring.datasource.password", () -> "");
    }

    @Test void validTokenConnectsAsItsUserAndExpires() throws Exception {
        var probe = new Probe();
        try (var socket = connect(probe, TestTokens.token(TestTokens.USER, Instant.now().plusSeconds(3)))) {
            assertThat(probe.frames.poll(5, SECONDS)).startsWith("CONNECTED\n");
            await().atMost(3, SECONDS).until(() -> users.getUser(TestTokens.USER) != null);
            assertThat(probe.closed.get(6, SECONDS).getCode()).isEqualTo(1008);
        }
    }

    @Test void rejectsAnonymousAndInvalidConnections() throws Exception {
        for (String token : new String[]{null, "invalid", TestTokens.token(TestTokens.USER, Instant.now().minusSeconds(1))}) {
            var probe = new Probe();
            try (var socket = connect(probe, token)) {
                assertThat(probe.frames.poll(5, SECONDS)).startsWith("ERROR\n");
                assertThat(probe.closed.get(5, SECONDS).getCode()).isNotEqualTo(1000);
            }
        }
    }

    @Test void authenticationDoesNotEnableGroupSubscriptions() throws Exception {
        var probe = new Probe();
        try (var socket = connect(probe, TestTokens.token(TestTokens.USER))) {
            assertThat(probe.frames.poll(5, SECONDS)).startsWith("CONNECTED\n");
            socket.sendMessage(new TextMessage("SUBSCRIBE\nid:1\ndestination:/topic/test\n\n\0"));
            assertThat(probe.frames.poll(5, SECONDS)).startsWith("ERROR\n");
        }
    }

    @Test void memberCanSubscribeReceiveAndUnsubscribe() throws Exception {
        UUID conversation = UUID.randomUUID();
        String destination = "/topic/conversations/" + conversation;
        when(access.canAccess(conversation, UUID.fromString(TestTokens.USER))).thenReturn(true);
        when(access.canDeliver(conversation, UUID.fromString(TestTokens.USER))).thenReturn(true);
        var probe = new Probe();
        try (var socket = connect(probe, TestTokens.token(TestTokens.USER))) {
            assertThat(probe.frames.poll(5, SECONDS)).startsWith("CONNECTED\n");
            socket.sendMessage(new TextMessage("SUBSCRIBE\nid:1\ndestination:" + destination + "\n\n\0"));
            await().atMost(5, SECONDS).until(() -> !subscriptions(destination).isEmpty());
            publisher.convertAndSend(destination, "authorized-message");
            assertThat(probe.frames.poll(5, SECONDS)).startsWith("MESSAGE\n").contains("authorized-message");
            socket.sendMessage(new TextMessage("UNSUBSCRIBE\nid:1\n\n\0"));
            await().atMost(5, SECONDS).until(() -> subscriptions(destination).isEmpty());
            publisher.convertAndSend(destination, "after-unsubscribe");
            assertThat(probe.frames.poll(250, TimeUnit.MILLISECONDS)).isNull();
            assertThat(socket.isOpen()).isTrue();
        }
        verify(access).canAccess(conversation, UUID.fromString(TestTokens.USER));
        verify(access).canDeliver(conversation, UUID.fromString(TestTokens.USER));
    }

    @Test void nonmemberCannotSubscribeToAValidConversation() throws Exception {
        UUID conversation = UUID.randomUUID();
        var probe = new Probe();
        try (var socket = connect(probe, TestTokens.token(TestTokens.USER))) {
            assertThat(probe.frames.poll(5, SECONDS)).startsWith("CONNECTED\n");
            socket.sendMessage(new TextMessage("SUBSCRIBE\nid:1\ndestination:/topic/conversations/" + conversation + "\n\n\0"));
            assertThat(probe.frames.poll(5, SECONDS)).startsWith("ERROR\n");
        }
        verify(access).canAccess(conversation, UUID.fromString(TestTokens.USER));
    }

    private org.springframework.util.MultiValueMap<String, String> subscriptions(String destination) {
        var headers = SimpMessageHeaderAccessor.create(SimpMessageType.MESSAGE);
        headers.setDestination(destination);
        return broker.getSubscriptionRegistry().findSubscriptions(MessageBuilder.createMessage(new byte[0], headers.getMessageHeaders()));
    }

    private WebSocketSession connect(Probe probe, String token) throws Exception {
        var socket = new StandardWebSocketClient().execute(probe, "ws://localhost:" + port + "/ws").get(5, SECONDS);
        socket.sendMessage(new TextMessage("CONNECT\naccept-version:1.2\nheart-beat:0,0\n"
                + (token == null ? "" : "Authorization:Bearer " + token + "\n") + "\n\0"));
        return socket;
    }

    private static class Probe extends TextWebSocketHandler {
        final LinkedBlockingQueue<String> frames = new LinkedBlockingQueue<>();
        final CompletableFuture<CloseStatus> closed = new CompletableFuture<>();
        @Override protected void handleTextMessage(WebSocketSession session, TextMessage message) { frames.add(message.getPayload()); }
        @Override public void afterConnectionClosed(WebSocketSession session, CloseStatus status) { closed.complete(status); }
    }

    @Configuration(proxyBeanMethods = false)
    @EnableAutoConfiguration
    @EnableWebSocketMessageBroker
    @EnableConfigurationProperties(BrokerRelayProperties.class)
    @Import({MessagingTokenConfig.class, MessagingSecurityConfig.class, BrokerRelayHealthIndicator.class})
    static class TestApp extends WebSocketConfig {
        TestApp(BrokerRelayProperties broker, JwtDecoder decoder, AuthenticatedSocketRegistry sockets, ChatAccessService access) {
            super(broker, decoder, sockets, access, "http://localhost:3000");
        }
        @Override public void configureMessageBroker(MessageBrokerRegistry registry) { registry.enableSimpleBroker("/topic"); }
    }
}
