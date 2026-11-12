package com.sociable.realtime;

import com.sociable.config.BrokerRelayProperties;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Import;
import org.springframework.messaging.simp.config.ChannelRegistration;
import org.springframework.messaging.simp.config.MessageBrokerRegistry;
import org.springframework.messaging.simp.stomp.StompReactorNettyCodec;
import org.springframework.messaging.tcp.reactor.ReactorNettyTcpClient;
import org.springframework.web.socket.config.annotation.EnableWebSocketMessageBroker;
import org.springframework.web.socket.config.annotation.StompEndpointRegistry;
import org.springframework.web.socket.config.annotation.WebSocketMessageBrokerConfigurer;

@Configuration
@ConditionalOnProperty(name = "app.websocket.enabled", havingValue = "true")
@EnableWebSocketMessageBroker
@EnableConfigurationProperties(BrokerRelayProperties.class)
@Import(StompConnectionListener.class)
public class WebSocketConfig implements WebSocketMessageBrokerConfigurer {

    private static final long HEARTBEAT_INTERVAL_MS = 10_000;

    private final BrokerRelayProperties broker;
    private final String frontendOrigin;

    public WebSocketConfig(
            BrokerRelayProperties broker,
            @Value("${app.frontend-origin:http://localhost:3000}") String frontendOrigin) {
        this.broker = broker;
        this.frontendOrigin = frontendOrigin;
    }

    @Override
    public void registerStompEndpoints(StompEndpointRegistry registry) {
        registry.addEndpoint("/ws").setAllowedOrigins(frontendOrigin);
    }

    @Override
    public void configureMessageBroker(MessageBrokerRegistry registry) {
        registry.setApplicationDestinationPrefixes("/app");
        registry.setUserDestinationPrefix("/user");
        registry.enableStompBrokerRelay("/topic", "/queue", "/exchange")
                .setVirtualHost(broker.virtualHost())
                .setClientLogin(broker.username())
                .setClientPasscode(broker.password())
                .setSystemLogin(broker.username())
                .setSystemPasscode(broker.password())
                .setSystemHeartbeatSendInterval(HEARTBEAT_INTERVAL_MS)
                .setSystemHeartbeatReceiveInterval(HEARTBEAT_INTERVAL_MS)
                .setUserRegistryBroadcast("/topic/sociable.internal.user-registry")
                .setUserDestinationBroadcast("/topic/sociable.internal.unresolved-user")
                .setTcpClient(new ReactorNettyTcpClient<>(client -> {
                    var configured = client.host(broker.host()).port(broker.port());
                    return broker.tls() ? configured.secure() : configured;
                }, new StompReactorNettyCodec()));
    }

    @Override
    public void configureClientInboundChannel(ChannelRegistration registration) {
        registration.interceptors(new StompControlFrameInterceptor());
    }
}
