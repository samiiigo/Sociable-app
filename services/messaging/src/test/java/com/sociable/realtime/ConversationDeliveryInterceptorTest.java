package com.sociable.realtime;

import com.sociable.service.ChatAccessService;
import org.junit.jupiter.api.Test;
import org.springframework.messaging.simp.*;
import org.springframework.messaging.support.MessageBuilder;
import java.util.UUID;
import static org.assertj.core.api.Assertions.*;
import static org.mockito.Mockito.*;

class ConversationDeliveryInterceptorTest {
    @Test void deniesDeliveryForExpiredAuthenticationEvenWithAnExistingSubscription() {
        var access = mock(ChatAccessService.class);
        var sockets = mock(AuthenticatedSocketRegistry.class);
        when(sockets.userId("session")).thenReturn(UUID.randomUUID().toString());
        when(sockets.isAuthenticated("session")).thenReturn(false);
        var headers = SimpMessageHeaderAccessor.create(SimpMessageType.MESSAGE);
        headers.setSessionId("session");
        headers.setDestination("/topic/conversations." + UUID.randomUUID());
        var message = MessageBuilder.createMessage("hello", headers.getMessageHeaders());
        assertThat(new ConversationDeliveryInterceptor(access, sockets).preSend(message, null)).isNull();
        verify(sockets).revoke("session");
        verifyNoInteractions(access);
    }

    @Test void usesLiveGrantPolicyAndRevokesWhenItDenies() {
        var access = mock(ChatAccessService.class);
        var sockets = mock(AuthenticatedSocketRegistry.class);
        var conversation = UUID.randomUUID();
        var user = UUID.randomUUID();
        when(sockets.isAuthenticated("session")).thenReturn(true);
        when(sockets.userId("session")).thenReturn(user.toString());
        when(access.canDeliver(conversation, user)).thenReturn(true, false);
        var headers = SimpMessageHeaderAccessor.create(SimpMessageType.MESSAGE);
        headers.setSessionId("session");
        headers.setDestination("/topic/conversations." + conversation);
        var message = MessageBuilder.createMessage("hello", headers.getMessageHeaders());
        var interceptor = new ConversationDeliveryInterceptor(access, sockets);
        assertThat(interceptor.preSend(message, null)).isSameAs(message);
        assertThat(interceptor.preSend(message, null)).isNull();
        verify(sockets).revoke("session");
        verify(access, times(2)).canDeliver(conversation, user);
    }

    @Test void deniesDeliveryWhenCoreFails() {
        var access = mock(ChatAccessService.class);
        var sockets = mock(AuthenticatedSocketRegistry.class);
        var conversation = UUID.randomUUID();
        var user = UUID.randomUUID();
        when(sockets.isAuthenticated("session")).thenReturn(true);
        when(sockets.userId("session")).thenReturn(user.toString());
        when(access.canDeliver(conversation, user)).thenThrow(new IllegalStateException());
        var headers = SimpMessageHeaderAccessor.create(SimpMessageType.MESSAGE);
        headers.setSessionId("session");
        headers.setDestination("/topic/conversations." + conversation);
        var message = MessageBuilder.createMessage("hello", headers.getMessageHeaders());
        assertThat(new ConversationDeliveryInterceptor(access, sockets).preSend(message, null)).isNull();
        verify(sockets).revoke("session");
    }
}
