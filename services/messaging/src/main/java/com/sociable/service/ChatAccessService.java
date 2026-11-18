package com.sociable.service;

import com.sociable.repository.ConversationRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Set;
import java.util.UUID;
import java.util.LinkedHashMap;

/** Owns conversation resolution and chat expiry; core owns membership facts. */
@Service
public class ChatAccessService {
    private final ConversationRepository conversations;
    private final CoreChatAccessClient core;
    private final Clock clock;
    private final Duration liveAccessTtl;
    private final BoundedCache<UUID, UUID> groupMappings = new BoundedCache<>(5000);
    private final BoundedCache<AccessKey, Boolean> livePermissions = new BoundedCache<>(10000);
    private final Object[] refreshLocks = java.util.stream.IntStream.range(0, 32).mapToObj(i -> new Object()).toArray();

    @Autowired
    public ChatAccessService(ConversationRepository conversations, CoreChatAccessClient core,
            @Value("${app.chat.live-access-cache-ttl-ms:5000}") long liveAccessTtlMs) {
        this(conversations, core, Clock.systemUTC(), liveAccessTtlMs);
    }

    ChatAccessService(ConversationRepository conversations, CoreChatAccessClient core, Clock clock) {
        this(conversations, core, clock, 5000);
    }

    ChatAccessService(ConversationRepository conversations, CoreChatAccessClient core, Clock clock, long liveAccessTtlMs) {
        if (liveAccessTtlMs < 0 || liveAccessTtlMs > 30000) {
            throw new IllegalArgumentException("Live access cache lifetime must be between 0 and 30000 ms");
        }
        this.conversations = conversations;
        this.core = core;
        this.clock = clock;
        this.liveAccessTtl = Duration.ofMillis(liveAccessTtlMs);
    }

    public boolean canAccess(UUID conversationId, UUID userId) {
        var key = new AccessKey(conversationId, userId);
        synchronized (refreshLock(key)) {
            // REST and SUBSCRIBE always resolve current facts, even if a live grant exists.
            return refresh(key, false);
        }
    }

    /** Live delivery only: positive grants expire locally and are never extended on cache hits. */
    public boolean canDeliver(UUID conversationId, UUID userId) {
        var key = new AccessKey(conversationId, userId);
        synchronized (refreshLock(key)) {
            if (livePermissions.get(key, clock.instant()) != null) { return true; }
            return refresh(key, true);
        }
    }

    private Object refreshLock(AccessKey key) {
        return refreshLocks[Math.floorMod(key.hashCode(), refreshLocks.length)];
    }

    private boolean refresh(AccessKey key, boolean useMappingCache) {
        livePermissions.remove(key);
        Instant started = clock.instant();
        try {
            UUID group = useMappingCache ? groupMappings.get(key.conversation(), started) : null;
            if (group == null) {
                group = conversations.findGroupId(key.conversation()).orElse(null);
                if (group == null) { groupMappings.remove(key.conversation()); return false; }
                groupMappings.put(key.conversation(), group, started.plusSeconds(60));
            }
            Instant deadline = accessDeadline(group, key.user());
            if (deadline == null || !clock.instant().isBefore(deadline)) { return false; }
            Instant cachedUntil = started.plus(liveAccessTtl);
            livePermissions.put(key, true, cachedUntil.isBefore(deadline) ? cachedUntil : deadline);
            return true;
        } catch (RuntimeException exception) {
            // No stale permission is reused when revalidation fails.
            return false;
        }
    }

    public void requireAccess(UUID conversationId, UUID userId) {
        if (!canAccess(conversationId, userId)) {
            throw new org.springframework.web.server.ResponseStatusException(
                    org.springframework.http.HttpStatus.FORBIDDEN, "Conversation access denied");
        }
    }

    /** Also supports authorizing conversation creation before a conversation exists. */
    public boolean canAccessGroup(UUID groupId, UUID userId) {
        Instant deadline = accessDeadline(groupId, userId);
        return deadline != null && clock.instant().isBefore(deadline);
    }

    private Instant accessDeadline(UUID groupId, UUID userId) {
        try {
            return core.findGroupAccess(groupId, userId).filter(access -> Boolean.TRUE.equals(access.member())
                    && Set.of("open", "full", "closed").contains(access.groupStatus() == null ? "" : access.groupStatus())
                    && access.eventEnd() != null)
                    .map(access -> access.eventEnd().toInstant().plus(24, ChronoUnit.HOURS)).orElse(null);
        } catch (RuntimeException exception) {
            return null;
        }
    }

    private record AccessKey(UUID conversation, UUID user) { }
    public void invalidateLiveUser(UUID user) {
        livePermissions.removeIf(key -> key.user().equals(user));
    }
    private record TimedValue<V>(V value, Instant expiresAt) { }

    /** Bounded per-replica caches: expiry is checked on every read, with LRU eviction. */
    private static final class BoundedCache<K, V> {
        private final int maximum;
        private final LinkedHashMap<K, TimedValue<V>> entries = new LinkedHashMap<>(16, 0.75f, true);
        BoundedCache(int maximum) { this.maximum = maximum; }
        synchronized V get(K key, Instant now) {
            var entry = entries.get(key);
            if (entry == null) { return null; }
            if (!now.isBefore(entry.expiresAt())) { entries.remove(key); return null; }
            return entry.value();
        }
        synchronized void put(K key, V value, Instant deadline) {
            entries.put(key, new TimedValue<>(value, deadline));
            if (entries.size() > maximum) { entries.remove(entries.keySet().iterator().next()); }
        }
        synchronized void remove(K key) { entries.remove(key); }
        synchronized void removeIf(java.util.function.Predicate<K> predicate) { entries.keySet().removeIf(predicate); }
    }
}
