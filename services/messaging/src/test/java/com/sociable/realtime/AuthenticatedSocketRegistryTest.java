package com.sociable.realtime;

import org.junit.jupiter.api.Test;
import org.springframework.web.socket.*;
import java.time.Instant;
import java.util.concurrent.TimeUnit;
import java.util.Map;
import java.util.concurrent.ScheduledFuture;
import org.springframework.test.util.ReflectionTestUtils;
import static org.assertj.core.api.Assertions.*;
import static org.mockito.Mockito.*;
import static org.awaitility.Awaitility.await;

class AuthenticatedSocketRegistryTest {
    @Test void reschedulesExpiryWhenTimerFiresEarly() throws Exception {
        try (var sockets = new AuthenticatedSocketRegistry()) {
            var socket = mock(WebSocketSession.class);
            when(socket.getId()).thenReturn("socket");
            when(socket.isOpen()).thenReturn(true);
            sockets.decorate(mock(WebSocketHandler.class)).afterConnectionEstablished(socket);
            sockets.authenticate("socket", Instant.now().plusSeconds(1));
            var entries = (Map<?, ?>) ReflectionTestUtils.getField(sockets, "sockets");
            var entry = entries.get("socket");
            var original = (ScheduledFuture<?>) ReflectionTestUtils.getField(entry, "timeout");
            // Simulate the scheduled callback firing early, without another timer to rescue it.
            original.cancel(false);
            ReflectionTestUtils.invokeMethod(sockets, "expire", "socket", entry);
            var replacement = (ScheduledFuture<?>) ReflectionTestUtils.getField(entry, "timeout");
            assertThat((Object) replacement).isNotSameAs(original);
            assertThat(replacement.isCancelled()).isFalse();
            verify(socket, never()).close(any(CloseStatus.class));
            assertThat(sockets.isAuthenticated("socket")).isTrue();
            await().atMost(3, TimeUnit.SECONDS).untilAsserted(() -> verify(socket).close(CloseStatus.POLICY_VIOLATION));
            assertThat(sockets.isAuthenticated("socket")).isFalse();
        }
    }

    @Test void closesExpiredSocketsWithoutWaitingForAnotherFrame() throws Exception {
        try (var sockets = new AuthenticatedSocketRegistry()) {
            var socket = mock(WebSocketSession.class);
            when(socket.getId()).thenReturn("socket");
            when(socket.isOpen()).thenReturn(true);
            sockets.decorate(mock(WebSocketHandler.class)).afterConnectionEstablished(socket);
            assertThat(sockets.isAuthenticated("socket")).isFalse();
            sockets.authenticate("socket", Instant.now().plusMillis(250));
            assertThat(sockets.isAuthenticated("socket")).isTrue();
            assertThatThrownBy(() -> sockets.authenticate("socket", Instant.now().plusSeconds(5)))
                    .isInstanceOf(IllegalArgumentException.class);
            await().atMost(3, TimeUnit.SECONDS).untilAsserted(() -> verify(socket).close(CloseStatus.POLICY_VIOLATION));
            assertThat(sockets.isAuthenticated("socket")).isFalse();
        }
    }
    @Test void removesClosedConnections() throws Exception {
        try (var sockets = new AuthenticatedSocketRegistry()) {
            var socket = mock(WebSocketSession.class);
            when(socket.getId()).thenReturn("socket");
            when(socket.isOpen()).thenReturn(true);
            var handler = sockets.decorate(mock(WebSocketHandler.class));
            handler.afterConnectionEstablished(socket);
            sockets.authenticate("socket", Instant.now().plusSeconds(60));
            handler.afterConnectionClosed(socket, CloseStatus.NORMAL);
            assertThat(sockets.isAuthenticated("socket")).isFalse();
        }
    }
}
