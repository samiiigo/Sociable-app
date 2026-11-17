package com.sociable.realtime;

import com.sociable.service.CoreChatAccessClient;
import org.junit.jupiter.api.Test;
import org.springframework.messaging.simp.*;
import org.springframework.messaging.support.MessageBuilder;
import java.util.UUID;
import static org.assertj.core.api.Assertions.*;
import static org.mockito.Mockito.*;

class ConversationDeliveryInterceptorTest {
    @Test void rechecksMembershipForEveryDeliveryAndRevokesAfterLeavingOrExpiry() {
        var access = mock(CoreChatAccessClient.class);
        var sockets = mock(AuthenticatedSocketRegistry.class);
        var conversation = UUID.randomUUID();
        var user = UUID.randomUUID();
        when(sockets.isAuthenticated("session")).thenReturn(true);
        when(sockets.userId("session")).thenReturn(user.toString());
        when(access.canAccess(conversation, user)).thenReturn(true, false);
        var headers = SimpMessageHeaderAccessor.create(SimpMessageType.MESSAGE);
        headers.setSessionId("session");
        headers.setDestination("/topic/conversations/" + conversation);
        var message = MessageBuilder.createMessage("hello", headers.getMessageHeaders());
        var interceptor = new ConversationDeliveryInterceptor(access, sockets);
        assertThat(interceptor.preSend(message, null)).isSameAs(message);
        assertThat(interceptor.preSend(message, null)).isNull();
        verify(sockets).revoke("session");
        verify(access, times(2)).canAccess(conversation, user);
    }

    @Test void deniesDeliveryWhenCoreFails() {
        var access = mock(CoreChatAccessClient.class);
        var sockets = mock(AuthenticatedSocketRegistry.class);
        var conversation = UUID.randomUUID();
        var user = UUID.randomUUID();
        when(sockets.isAuthenticated("session")).thenReturn(true);
        when(sockets.userId("session")).thenReturn(user.toString());
        when(access.canAccess(conversation, user)).thenThrow(new IllegalStateException());
        var headers = SimpMessageHeaderAccessor.create(SimpMessageType.MESSAGE);
        headers.setSessionId("session");
        headers.setDestination("/topic/conversations/" + conversation);
        var message = MessageBuilder.createMessage("hello", headers.getMessageHeaders());
        assertThat(new ConversationDeliveryInterceptor(access, sockets).preSend(message, null)).isNull();
        verify(sockets).revoke("session");
    }
}
