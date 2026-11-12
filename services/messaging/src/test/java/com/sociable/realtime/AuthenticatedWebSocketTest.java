package com.sociable.realtime;

import com.sociable.config.*;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.autoconfigure.EnableAutoConfiguration;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Import;
import org.springframework.messaging.simp.config.MessageBrokerRegistry;
import org.springframework.messaging.simp.user.SimpUserRegistry;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.web.socket.*;
import org.springframework.web.socket.client.standard.StandardWebSocketClient;
import org.springframework.web.socket.config.annotation.EnableWebSocketMessageBroker;
import org.springframework.web.socket.handler.TextWebSocketHandler;
import java.time.Instant;
import java.util.concurrent.*;
import static java.util.concurrent.TimeUnit.SECONDS;
import static org.assertj.core.api.Assertions.*;
import static org.awaitility.Awaitility.await;

// Uses only a test-local broker so the real transport/authentication boundary is tested without Docker.
@SpringBootTest(classes = AuthenticatedWebSocketTest.TestApp.class,
        webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = {"app.websocket.enabled=true", "app.broker.username=test", "app.broker.password=test"})
class AuthenticatedWebSocketTest {
    @LocalServerPort int port;
    @Autowired SimpUserRegistry users;
    @DynamicPropertySource static void secret(DynamicPropertyRegistry registry) {
        registry.add("MESSAGING_TOKEN_SECRET", () -> TestTokens.SECRET);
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
        TestApp(BrokerRelayProperties broker, JwtDecoder decoder, AuthenticatedSocketRegistry sockets) {
            super(broker, decoder, sockets, "http://localhost:3000");
        }
        @Override public void configureMessageBroker(MessageBrokerRegistry registry) { registry.enableSimpleBroker("/topic"); }
    }
}
