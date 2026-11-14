package com.sociable.realtime;

import com.sociable.service.CoreChatAccessClient;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.messaging.*;
import org.springframework.messaging.simp.stomp.*;
import org.springframework.messaging.support.*;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import java.util.List;
import java.util.UUID;
import static org.assertj.core.api.Assertions.*;
import static org.mockito.Mockito.*;

class StompControlFrameInterceptorTest {
    private final CoreChatAccessClient access = mock(CoreChatAccessClient.class);
    private final StompControlFrameInterceptor interceptor = new StompControlFrameInterceptor(access);
    private final ExecutorSubscribableChannel channel = new ExecutorSubscribableChannel();
    private final UUID user = UUID.randomUUID();
    private final UUID conversation = UUID.randomUUID();

    private Message<byte[]> frame(StompCommand command, String destination, boolean authenticated) {
        var headers = StompHeaderAccessor.create(command);
        headers.setSessionId("socket");
        headers.setSubscriptionId("1");
        if (destination != null) headers.setDestination(destination);
        if (authenticated) headers.setUser(UsernamePasswordAuthenticationToken.authenticated(user.toString(), null, List.of()));
        return MessageBuilder.createMessage(new byte[0], headers.getMessageHeaders());
    }
    @Test void allowsCurrentMemberUsingVerifiedPrincipal() {
        when(access.canAccess(conversation, user)).thenReturn(true);
        var message = frame(StompCommand.SUBSCRIBE, "/topic/conversations/" + conversation, true);
        assertThat(interceptor.preSend(message, channel)).isSameAs(message);
        verify(access).canAccess(conversation, user);
    }
    @Test void deniesNonmembersAndCoreFailures() {
        var message = frame(StompCommand.SUBSCRIBE, "/topic/conversations/" + conversation, true);
        assertThatThrownBy(() -> interceptor.preSend(message, channel)).isInstanceOf(MessageDeliveryException.class);
        when(access.canAccess(conversation, user)).thenThrow(new IllegalStateException("core unavailable"));
        assertThatThrownBy(() -> interceptor.preSend(message, channel)).isInstanceOf(MessageDeliveryException.class);
    }
    @Test void deniesAnonymousSubscriptions() {
        assertThatThrownBy(() -> interceptor.preSend(frame(StompCommand.SUBSCRIBE,
                "/topic/conversations/" + conversation, false), channel)).isInstanceOf(MessageDeliveryException.class);
        verifyNoInteractions(access);
    }
    @ParameterizedTest
    @ValueSource(strings = {"/topic/conversations/*", "/topic/conversations/#", "/topic/conversations/not-a-uuid",
            "/topic/sociable.internal.user-registry", "/queue/test", "/user/queue/test", "/exchange/amq.topic/test",
            "/topic/conversations/00000000-0000-0000-0000-000000000000/extra"})
    void deniesOtherDestinationsWithoutCallingCore(String destination) {
        assertThatThrownBy(() -> interceptor.preSend(frame(StompCommand.SUBSCRIBE, destination, true), channel))
                .isInstanceOf(MessageDeliveryException.class);
        verifyNoInteractions(access);
    }
    @Test void deniesQueueOverridesAndForgedIdentityHeaders() {
        var headers = StompHeaderAccessor.create(StompCommand.SUBSCRIBE);
        headers.setDestination("/topic/conversations/" + conversation);
        headers.setUser(UsernamePasswordAuthenticationToken.authenticated(user.toString(), null, List.of()));
        headers.setNativeHeader("x-queue-name", "another-users-queue");
        assertThatThrownBy(() -> interceptor.preSend(MessageBuilder.createMessage(new byte[0], headers.getMessageHeaders()), channel))
                .isInstanceOf(MessageDeliveryException.class);
        verifyNoInteractions(access);
    }
    @Test void allowsAuthenticatedUnsubscribeButDeniesClientSend() {
        var unsubscribe = frame(StompCommand.UNSUBSCRIBE, null, true);
        assertThat(interceptor.preSend(unsubscribe, channel)).isSameAs(unsubscribe);
        assertThatThrownBy(() -> interceptor.preSend(frame(StompCommand.UNSUBSCRIBE, null, false), channel))
                .isInstanceOf(MessageDeliveryException.class);
        assertThatThrownBy(() -> interceptor.preSend(frame(StompCommand.SEND, "/topic/conversations/" + conversation, true), channel))
                .isInstanceOf(MessageDeliveryException.class);
        verifyNoInteractions(access);
    }
}
