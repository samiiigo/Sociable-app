package com.sociable.realtime;

import org.springframework.web.socket.*;
import org.springframework.web.socket.handler.WebSocketHandlerDecorator;
import org.springframework.web.socket.handler.WebSocketHandlerDecoratorFactory;

import java.io.IOException;
import java.time.Duration;
import java.time.Instant;
import java.util.Map;
import java.util.concurrent.*;

/** Tracks transport sessions, authentication deadlines, and token expiration without HTTP session sharing. */
public class AuthenticatedSocketRegistry implements WebSocketHandlerDecoratorFactory, AutoCloseable {
    private final Map<String, Entry> sockets = new ConcurrentHashMap<>();
    private final ScheduledThreadPoolExecutor scheduler = new ScheduledThreadPoolExecutor(1, runnable -> {
        var thread = new Thread(runnable, "messaging-token-expiry");
        thread.setDaemon(true);
        return thread;
    });

    public AuthenticatedSocketRegistry() { scheduler.setRemoveOnCancelPolicy(true); }

    @Override
    public WebSocketHandler decorate(WebSocketHandler handler) {
        return new WebSocketHandlerDecorator(handler) {
            @Override public void afterConnectionEstablished(WebSocketSession session) throws Exception {
                var entry = new Entry(session);
                sockets.put(session.getId(), entry);
                synchronized (entry) {
                    entry.timeout = scheduler.schedule(() -> expire(session.getId(), entry), 15, TimeUnit.SECONDS);
                }
                try { super.afterConnectionEstablished(session); }
                catch (Exception exception) { remove(session.getId()); throw exception; }
            }
            @Override public void afterConnectionClosed(WebSocketSession session, CloseStatus status) throws Exception {
                remove(session.getId());
                super.afterConnectionClosed(session, status);
            }
        };
    }

    public void authenticate(String sessionId, Instant expiresAt) {
        authenticate(sessionId, expiresAt, null);
    }

    public void authenticate(String sessionId, Instant expiresAt, String userId) {
        Entry entry = sockets.get(sessionId);
        if (entry == null) { throw new IllegalArgumentException("Unknown connection"); }
        synchronized (entry) {
            if (entry.expiresAt != null || !entry.session.isOpen() || !expiresAt.isAfter(Instant.now())) {
                throw new IllegalArgumentException("Invalid connection authentication");
            }
            entry.expiresAt = expiresAt;
            entry.userId = userId;
            entry.timeout.cancel(false);
            entry.timeout = scheduler.schedule(() -> expire(sessionId, entry),
                    Math.max(0, Duration.between(Instant.now(), expiresAt).toMillis()), TimeUnit.MILLISECONDS);
        }
    }

    public boolean isAuthenticated(String sessionId) {
        if (sessionId == null) { return false; }
        Entry entry = sockets.get(sessionId);
        if (entry == null) { return false; }
        synchronized (entry) {
            return entry.expiresAt != null && Instant.now().isBefore(entry.expiresAt) && entry.session.isOpen();
        }
    }

    public String userId(String sessionId) {
        if (sessionId == null) { return null; }
        Entry entry = sockets.get(sessionId);
        if (entry == null) { return null; }
        synchronized (entry) { return entry.userId; }
    }

    private void expire(String id, Entry entry) {
        synchronized (entry) {
            // An authentication deadline can already be queued when a valid CONNECT reschedules it.
            if (entry.expiresAt != null && Instant.now().isBefore(entry.expiresAt)) { return; }
            if (!sockets.remove(id, entry)) { return; }
            try { entry.session.close(CloseStatus.POLICY_VIOLATION); }
            catch (IOException ignored) { /* Transport may already have closed. */ }
        }
    }

    public void revoke(String id) {
        Entry entry = sockets.remove(id);
        if (entry == null) { return; }
        synchronized (entry) {
            entry.timeout.cancel(false);
            try { entry.session.close(CloseStatus.POLICY_VIOLATION); }
            catch (IOException ignored) { /* Transport may already have closed. */ }
        }
    }

    private void remove(String id) {
        Entry entry = sockets.remove(id);
        if (entry != null) { synchronized (entry) { entry.timeout.cancel(false); } }
    }

    @Override public void close() {
        scheduler.shutdownNow();
        sockets.forEach((id, entry) -> {
            try { entry.session.close(CloseStatus.GOING_AWAY); } catch (IOException ignored) { }
        });
        sockets.clear();
    }

    private static final class Entry {
        final WebSocketSession session;
        Instant expiresAt;
        String userId;
        ScheduledFuture<?> timeout;
        Entry(WebSocketSession session) { this.session = session; }
    }
}
