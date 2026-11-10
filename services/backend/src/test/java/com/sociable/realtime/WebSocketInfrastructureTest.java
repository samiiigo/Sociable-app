package com.sociable.realtime;

import com.sociable.config.SecurityConfig;
import com.sociable.service.AuthService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.boot.autoconfigure.EnableAutoConfiguration;
import org.springframework.boot.autoconfigure.jdbc.DataSourceAutoConfiguration;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Import;
import org.springframework.web.socket.CloseStatus;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketSession;
import org.springframework.web.socket.client.standard.StandardWebSocketClient;
import org.springframework.web.socket.handler.TextWebSocketHandler;

import java.util.concurrent.CompletableFuture;
import java.util.concurrent.LinkedBlockingQueue;

import static java.util.concurrent.TimeUnit.SECONDS;
import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest(
        classes = WebSocketInfrastructureTest.TestApplication.class,
        webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = "app.websocket.enabled=true")
class WebSocketInfrastructureTest {

    @Configuration(proxyBeanMethods = false)
    @EnableAutoConfiguration(exclude = DataSourceAutoConfiguration.class)
    @Import({SecurityConfig.class, WebSocketConfig.class})
    static class TestApplication {
    }

    @MockBean
    private AuthService authService;

    @LocalServerPort
    private int port;

    @Test
    void connectsNegotiatesHeartbeatsAndDisconnects() throws Exception {
        var client = new StompProbe();
        try (var socket = connect(client)) {
            assertThat(client.frames.poll(5, SECONDS))
                    .startsWith("CONNECTED\n")
                    .contains("heart-beat:10000,10000\n");

            socket.sendMessage(new TextMessage("DISCONNECT\nreceipt:goodbye\n\n\0"));
            assertThat(client.frames.poll(5, SECONDS))
                    .startsWith("RECEIPT\n")
                    .contains("receipt-id:goodbye\n");
            socket.close();
            assertThat(client.closed.get(5, SECONDS)).isEqualTo(CloseStatus.NORMAL);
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
        var socket = new StandardWebSocketClient()
                .execute(client, "ws://localhost:" + port + "/ws")
                .get(5, SECONDS);
        socket.sendMessage(new TextMessage("CONNECT\naccept-version:1.2\nheart-beat:10000,10000\n\n\0"));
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
