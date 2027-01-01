package com.sociable.realtime;

import com.sociable.config.MessagingSecurityConfig;
import com.sociable.service.ChatAccessService;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.autoconfigure.EnableAutoConfiguration;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Import;
import org.springframework.messaging.simp.stomp.StompBrokerRelayMessageHandler;
import org.springframework.web.socket.CloseStatus;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketSession;
import org.springframework.web.socket.client.standard.StandardWebSocketClient;
import org.springframework.web.socket.handler.TextWebSocketHandler;
import org.springframework.web.socket.messaging.SubProtocolWebSocketHandler;

import java.util.concurrent.CompletableFuture;
import java.util.concurrent.LinkedBlockingQueue;

import static java.util.concurrent.TimeUnit.SECONDS;
import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;

@SpringBootTest(
        classes = WebSocketInfrastructureTest.TestApplication.class,
        webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = "app.websocket.enabled=true")
class WebSocketInfrastructureTest extends RabbitMqIntegrationSupport {

    @MockBean
    private ChatAccessService access;

    @Configuration(proxyBeanMethods = false)
    @EnableAutoConfiguration
    @Import({MessagingSecurityConfig.class, WebSocketConfig.class, BrokerRelayHealthIndicator.class})
    static class TestApplication {
    }

    @LocalServerPort
    private int port;

    @Autowired
    private SubProtocolWebSocketHandler serverSockets;

    @Autowired
    private StompBrokerRelayMessageHandler brokerRelay;

    @AfterEach
    void verifiesServerSessionCleanup() {
        await().atMost(5, SECONDS).untilAsserted(() ->
                assertThat(serverSockets.getStats().getWebSocketSessions()).isZero());
    }

    @Test
    void connectsNegotiatesHeartbeatsAndDisconnects() throws Exception {
        var client = new StompProbe();
        try (var socket = connect(client)) {
            assertThat(client.frames.poll(5, SECONDS))
                    .startsWith("CONNECTED\n")
                    .contains("heart-beat:10000,10000\n");
            assertThat(serverSockets.getStats().getWebSocketSessions()).isEqualTo(1);

            socket.sendMessage(new TextMessage("DISCONNECT\nreceipt:goodbye\n\n\0"));
            assertThat(client.frames.poll(5, SECONDS))
                    .startsWith("RECEIPT\n")
                    .contains("receipt-id:goodbye\n");
            socket.close();
            assertThat(client.closed.get(5, SECONDS)).isEqualTo(CloseStatus.NORMAL);
        }
    }

    @Test
    void cleansUpWhenTransportClosesWithoutStompDisconnect() throws Exception {
        var client = new StompProbe();
        try (var socket = connect(client)) {
            assertThat(client.frames.poll(5, SECONDS)).startsWith("CONNECTED\n");
            assertThat(serverSockets.getStats().getWebSocketSessions()).isEqualTo(1);

            socket.close();

            assertThat(client.closed.get(5, SECONDS)).isEqualTo(CloseStatus.NORMAL);
        }
    }

    @Test
    void timesOutMissingHeartbeatsCleansUpAndAcceptsANewConnection() throws Exception {
        var silentClient = new StompProbe();
        try (var socket = connect(silentClient)) {
            assertThat(silentClient.frames.poll(5, SECONDS)).startsWith("CONNECTED\n");
            assertThat(serverSockets.getStats().getWebSocketSessions()).isEqualTo(1);

            // The probe advertises client heartbeats but deliberately never sends them.
            assertThat(silentClient.closed.get(50, SECONDS).getCode())
                    .isEqualTo(CloseStatus.PROTOCOL_ERROR.getCode());
            assertThat(socket.isOpen()).isFalse();
            await().atMost(5, SECONDS).untilAsserted(() ->
                    assertThat(serverSockets.getStats().getWebSocketSessions()).isZero());
        }

        var newClient = new StompProbe();
        try (var socket = connect(newClient)) {
            assertThat(newClient.frames.poll(5, SECONDS)).startsWith("CONNECTED\n");
            assertThat(socket.isOpen()).isTrue();
            assertThat(serverSockets.getStats().getWebSocketSessions()).isEqualTo(1);
        }
    }

    @ParameterizedTest
    @ValueSource(strings = {
            "SEND\ndestination:/topic/test\n\nhello\0",
            "SUBSCRIBE\nid:1\ndestination:/topic/test\n\n\0"
    })
    void rejectsApplicationFrames(String frame) throws Exception {
        var client = new StompProbe();
        try (var socket = connect(client)) {
            assertThat(client.frames.poll(5, SECONDS)).startsWith("CONNECTED\n");
            socket.sendMessage(new TextMessage(frame));
            assertThat(client.frames.poll(5, SECONDS)).startsWith("ERROR\n");
            assertThat(client.closed.get(5, SECONDS).getCode()).isEqualTo(CloseStatus.PROTOCOL_ERROR.getCode());
        }
    }

    private WebSocketSession connect(StompProbe client) throws Exception {
        await().atMost(15, SECONDS).until(brokerRelay::isBrokerAvailable);
        var socket = new StandardWebSocketClient()
                .execute(client, "ws://localhost:" + port + "/ws")
                .get(5, SECONDS);
        socket.sendMessage(new TextMessage("CONNECT\naccept-version:1.2\nheart-beat:10000,10000\nAuthorization:Bearer "
                + TestTokens.token(TestTokens.USER) + "\n\n\0"));
        return socket;
    }

    private static class StompProbe extends TextWebSocketHandler {
        private final LinkedBlockingQueue<String> frames = new LinkedBlockingQueue<>();
        private final CompletableFuture<CloseStatus> closed = new CompletableFuture<>();

        @Override
        protected void handleTextMessage(WebSocketSession session, TextMessage message) {
            frames.add(message.getPayload());
        }

        @Override
        public void afterConnectionClosed(WebSocketSession session, CloseStatus status) {
            closed.complete(status);
        }
    }
}
