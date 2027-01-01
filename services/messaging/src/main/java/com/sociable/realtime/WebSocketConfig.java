package com.sociable.realtime;

import com.sociable.config.BrokerRelayProperties;
import com.sociable.config.MessagingTokenConfig;
import com.sociable.config.ChatAuthorizationConfig;
import com.sociable.service.ChatAccessService;
import org.springframework.context.annotation.Bean;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.web.socket.config.annotation.WebSocketTransportRegistration;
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
@Import({StompConnectionListener.class, MessagingTokenConfig.class, ChatAuthorizationConfig.class})
public class WebSocketConfig implements WebSocketMessageBrokerConfigurer {

    private static final long HEARTBEAT_INTERVAL_MS = 10_000;

    private final BrokerRelayProperties broker;
    private final String frontendOrigin;
    private final JwtDecoder decoder;
    private final AuthenticatedSocketRegistry sockets;
    private final ChatAccessService access;

    public WebSocketConfig(
            BrokerRelayProperties broker,
            JwtDecoder decoder,
            AuthenticatedSocketRegistry sockets,
            ChatAccessService access,
            @Value("${app.frontend-origin:http://localhost:3000}") String frontendOrigin) {
        this.broker = broker;
        this.decoder = decoder;
        this.sockets = sockets;
        this.access = access;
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
        registration.interceptors(new StompTokenAuthenticationInterceptor(decoder, sockets),
                new StompControlFrameInterceptor(access));
    }

    @Override
    public void configureClientOutboundChannel(ChannelRegistration registration) {
        registration.interceptors(new ConversationDeliveryInterceptor(access, sockets));
    }

    @Bean(destroyMethod = "close")
    public static AuthenticatedSocketRegistry authenticatedSocketRegistry(
            org.springframework.beans.factory.ObjectProvider<com.sociable.service.UnreadService> unread,
            org.springframework.beans.factory.ObjectProvider<com.sociable.service.ChatRevocationService> revocations) {
        return new AuthenticatedSocketRegistry(unread.getIfAvailable(), revocations.getIfAvailable());
    }

    @Override
    public void configureWebSocketTransport(WebSocketTransportRegistration registration) {
        registration.addDecoratorFactory(sockets).setTimeToFirstMessage(15_000);
    }
}
