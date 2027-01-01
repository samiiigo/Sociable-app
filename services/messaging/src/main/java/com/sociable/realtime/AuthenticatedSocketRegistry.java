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
    private final com.sociable.service.UnreadService unread;
    private final com.sociable.service.ChatRevocationService revocations;
    private final ScheduledThreadPoolExecutor revocationScheduler = new ScheduledThreadPoolExecutor(1, runnable -> {
        var thread = new Thread(runnable, "messaging-access-revocation");
        thread.setDaemon(true);
        return thread;
    });
    private final Map<String, Entry> sockets = new ConcurrentHashMap<>();
    private final ScheduledThreadPoolExecutor scheduler = new ScheduledThreadPoolExecutor(1, runnable -> {
        var thread = new Thread(runnable, "messaging-token-expiry");
        thread.setDaemon(true);
        return thread;
    });

    public AuthenticatedSocketRegistry() { this(null); }
    public AuthenticatedSocketRegistry(com.sociable.service.UnreadService unread) {
        this(unread, null);
    }
    public AuthenticatedSocketRegistry(com.sociable.service.UnreadService unread,
            com.sociable.service.ChatRevocationService revocations) {
        this.unread = unread;
        this.revocations = revocations;
        scheduler.setRemoveOnCancelPolicy(true);
        if (unread != null) { scheduler.scheduleWithFixedDelay(this::renewPresence, 10, 10, TimeUnit.SECONDS); }
        if (revocations != null) { revocationScheduler.scheduleWithFixedDelay(this::checkRevocations, 2, 2, TimeUnit.SECONDS); }
    }

    void checkRevocations() {
        var connected = new java.util.HashMap<String, java.util.UUID>();
        sockets.forEach((id, entry) -> {
            synchronized (entry) {
                if (entry.userId != null) { connected.put(id, java.util.UUID.fromString(entry.userId)); }
            }
        });
        if (connected.isEmpty()) { return; }
        try {
            var current = revocations.revisions(new java.util.HashSet<>(connected.values()));
            connected.forEach((id, user) -> {
                var entry = sockets.get(id);
                if (entry == null) { return; }
                synchronized (entry) {
                    if (!java.util.Objects.equals(entry.revision, current.get(user))) {
                        revocations.invalidate(user);
                        revoke(id);
                    }
                }
            });
        } catch (RuntimeException exception) {
            // Fail closed when the shared revocation state cannot be checked.
            connected.forEach((id, user) -> { revocations.invalidate(user); revoke(id); });
        }
    }

    private void renewPresence() {
        var leases = new java.util.ArrayList<com.sociable.service.UnreadService.Lease>();
        sockets.forEach((id, entry) -> {
            synchronized (entry) {
                if (entry.userId != null && isAuthenticated(id)) {
                    leases.add(new com.sociable.service.UnreadService.Lease(id, java.util.UUID.fromString(entry.userId), entry.expiresAt));
                }
            }
        });
        try { unread.renew(leases); }
        catch (RuntimeException ignored) { /* Leases expire if the database is unavailable. */ }
    }

    private void disconnected(Entry entry) {
        if (unread != null && entry.userId != null) {
            try { unread.disconnect(entry.session.getId(), java.util.UUID.fromString(entry.userId)); }
            catch (RuntimeException ignored) { /* Crash/outage cleanup uses the lease deadline. */ }
        }
    }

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
            if (revocations != null && userId != null) { entry.revision = revocations.revision(java.util.UUID.fromString(userId)); }
            if (unread != null && userId != null) { unread.connect(sessionId, java.util.UUID.fromString(userId), expiresAt); }
            entry.expiresAt = expiresAt;
            entry.userId = userId;
            entry.timeout.cancel(false);
            scheduleExpiry(sessionId, entry);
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

    private void scheduleExpiry(String id, Entry entry) {
        // Round up so sub-millisecond time remaining cannot schedule an early expiry.
        entry.timeout = scheduler.schedule(() -> expire(id, entry),
                Math.max(0, Duration.between(Instant.now(), entry.expiresAt).toMillis()) + 1,
                TimeUnit.MILLISECONDS);
    }

    private void expire(String id, Entry entry) {
        synchronized (entry) {
            if (sockets.get(id) != entry) { return; }
            // An authentication deadline can already be queued when a valid CONNECT reschedules it.
            if (entry.expiresAt != null && Instant.now().isBefore(entry.expiresAt)) {
                entry.timeout.cancel(false);
                scheduleExpiry(id, entry);
                return;
            }
            if (!sockets.remove(id, entry)) { return; }
            disconnected(entry);
            try { entry.session.close(CloseStatus.POLICY_VIOLATION); }
            catch (IOException ignored) { /* Transport may already have closed. */ }
        }
    }

    public void revoke(String id) {
        Entry entry = sockets.remove(id);
        if (entry == null) { return; }
        synchronized (entry) {
            disconnected(entry);
            entry.timeout.cancel(false);
            try { entry.session.close(CloseStatus.POLICY_VIOLATION); }
            catch (IOException ignored) { /* Transport may already have closed. */ }
        }
    }

    private void remove(String id) {
        Entry entry = sockets.remove(id);
        if (entry != null) { synchronized (entry) { entry.timeout.cancel(false); disconnected(entry); } }
    }

    @Override public void close() {
        revocationScheduler.shutdownNow();
        scheduler.shutdownNow();
        sockets.forEach((id, entry) -> {
            disconnected(entry);
            try { entry.session.close(CloseStatus.GOING_AWAY); } catch (IOException ignored) { }
        });
        sockets.clear();
    }

    private static final class Entry {
        final WebSocketSession session;
        Instant expiresAt;
        String userId;
        java.util.UUID revision;
        ScheduledFuture<?> timeout;
        Entry(WebSocketSession session) { this.session = session; }
    }
}
