package com.sociable.realtime;

import com.sociable.config.BrokerRelayProperties;
import com.sociable.config.MessagingSecurityConfig;
import com.sociable.config.MessagingTokenConfig;
import com.sociable.service.CoreChatAccessClient;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.EnableAutoConfiguration;
import org.springframework.boot.builder.SpringApplicationBuilder;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.boot.web.servlet.context.ServletWebServerApplicationContext;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Import;
import org.springframework.messaging.Message;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.MessageDeliveryException;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.messaging.simp.user.SimpUserRegistry;
import org.springframework.messaging.simp.config.ChannelRegistration;
import org.springframework.messaging.simp.stomp.StompBrokerRelayMessageHandler;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.support.ChannelInterceptor;
import org.springframework.messaging.support.MessageHeaderAccessor;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketSession;
import org.springframework.web.socket.client.standard.StandardWebSocketClient;
import org.springframework.web.socket.config.annotation.EnableWebSocketMessageBroker;
import org.springframework.web.socket.handler.TextWebSocketHandler;

import java.util.concurrent.LinkedBlockingQueue;

import static java.util.concurrent.TimeUnit.SECONDS;
import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;

class RelayAcrossReplicasTest extends RabbitMqIntegrationSupport {
    @Test
    void deliversTopicsAndPrivateUpdatesAcrossTwoIndependentServers() throws Exception {
        try (var first = startReplica(); var second = startReplica()) {
            await().atMost(20, SECONDS).until(() ->
                    first.getBean(StompBrokerRelayMessageHandler.class).isBrokerAvailable()
                    && second.getBean(StompBrokerRelayMessageHandler.class).isBrokerAvailable());
            var firstProbe = new Probe();
            var secondProbe = new Probe();
            try (var firstSocket = connect(first, firstProbe, TestTokens.USER);
                 var secondSocket = connect(second, secondProbe, TestTokens.OTHER_USER)) {
                subscribe(firstSocket, firstProbe, "/topic/relay-test", "topic");
                subscribe(secondSocket, secondProbe, "/topic/relay-test", "topic");
                subscribe(secondSocket, secondProbe, "/user/exchange/amq.direct/relay-test", "private");

                // The recipient only exists on the second replica. Wait for registry propagation.
                await().atMost(30, SECONDS).until(() ->
                        first.getBean(SimpUserRegistry.class).getUser(TestTokens.OTHER_USER) != null);
                var publisher = first.getBean(SimpMessagingTemplate.class);
                publisher.convertAndSend("/topic/relay-test", "cross-replica-topic");
                assertThat(firstProbe.frames.poll(10, SECONDS)).contains("cross-replica-topic");
                assertThat(secondProbe.frames.poll(10, SECONDS)).contains("cross-replica-topic");
                publisher.convertAndSendToUser(TestTokens.OTHER_USER, "/exchange/amq.direct/relay-test", "private-update");
                assertThat(secondProbe.frames.poll(10, SECONDS)).contains("private-update");
                assertThat(firstProbe.frames.poll(1, SECONDS)).isNull();
            }
        }
    }

    private ServletWebServerApplicationContext startReplica() {
        return (ServletWebServerApplicationContext) new SpringApplicationBuilder(TestReplica.class).run(
                "--server.port=0", "--app.websocket.enabled=true",
                "--app.broker.host=" + RABBITMQ.getHost(),
                "--app.broker.port=" + RABBITMQ.getMappedPort(61613),
                "--app.broker.virtual-host=/", "--app.broker.username=integration",
                "--app.broker.password=integration-only", "--MESSAGING_TOKEN_SECRET=" + TestTokens.SECRET,
                "--spring.datasource.url=jdbc:h2:mem:replica-" + java.util.UUID.randomUUID(),
                "--spring.datasource.driver-class-name=org.h2.Driver",
                "--spring.datasource.username=sa", "--spring.datasource.password=");
    }

    private WebSocketSession connect(ServletWebServerApplicationContext context, Probe probe, String user) throws Exception {
        var socket = new StandardWebSocketClient()
                .execute(probe, "ws://localhost:" + context.getWebServer().getPort() + "/ws").get(10, SECONDS);
        socket.sendMessage(new TextMessage("CONNECT\naccept-version:1.2\nheart-beat:0,0\nAuthorization:Bearer "
                + TestTokens.token(user) + "\n\n\0"));
        assertThat(probe.frames.poll(10, SECONDS)).startsWith("CONNECTED\n");
        return socket;
    }

    private void subscribe(WebSocketSession socket, Probe probe, String destination, String id) throws Exception {
        socket.sendMessage(new TextMessage("SUBSCRIBE\nid:" + id + "\ndestination:" + destination
                + "\nreceipt:" + id + "\n\n\0"));
        assertThat(probe.frames.poll(10, SECONDS)).startsWith("RECEIPT\n").contains("receipt-id:" + id);
    }

    private static class Probe extends TextWebSocketHandler {
        final LinkedBlockingQueue<String> frames = new LinkedBlockingQueue<>();
        @Override
        protected void handleTextMessage(WebSocketSession session, TextMessage message) {
            if (!message.getPayload().isBlank()) {
                frames.add(message.getPayload());
            }
        }
    }

    // Fixture identities and subscriptions exist only in test sources. Production retains its deny policy.
    @Configuration(proxyBeanMethods = false)
    @EnableAutoConfiguration
    @EnableWebSocketMessageBroker
    @EnableConfigurationProperties(BrokerRelayProperties.class)
    @Import({MessagingSecurityConfig.class, BrokerRelayHealthIndicator.class, MessagingTokenConfig.class})
    static class TestReplica extends WebSocketConfig {
        private final JwtDecoder decoder;
        private final AuthenticatedSocketRegistry sockets;
        TestReplica(BrokerRelayProperties broker, JwtDecoder decoder, AuthenticatedSocketRegistry sockets,
                    @Value("${app.frontend-origin}") String origin) {
            super(broker, decoder, sockets, new CoreChatAccessClient("http://localhost:8080", ""), origin);
            this.decoder = decoder;
            this.sockets = sockets;
        }

        @Override
        public void configureClientInboundChannel(ChannelRegistration registration) {
            registration.interceptors(new StompTokenAuthenticationInterceptor(decoder, sockets), new ChannelInterceptor() {
                @Override
                public Message<?> preSend(Message<?> message, MessageChannel channel) {
                    var headers = MessageHeaderAccessor.getAccessor(message, StompHeaderAccessor.class);
                    if (headers != null && headers.getCommand() == StompCommand.SUBSCRIBE
                            && ("/topic/relay-test".equals(headers.getDestination())
                            || "/user/exchange/amq.direct/relay-test".equals(headers.getDestination()))) {
                        return message;
                    }
                    return new StompControlFrameInterceptor(new CoreChatAccessClient("http://localhost:8080", "")).preSend(message, channel);
                }
            });
        }
    }
}
