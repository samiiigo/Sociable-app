package com.sociable.service;

import com.sociable.repository.ConversationRepository;
import org.junit.jupiter.api.Test;
import java.time.*;
import java.util.*;
import java.util.concurrent.*;
import static org.assertj.core.api.Assertions.*;
import static org.mockito.Mockito.*;

class LiveChatAccessTest {
    final ConversationRepository conversations = mock(ConversationRepository.class);
    final CoreChatAccessClient core = mock(CoreChatAccessClient.class);
    final MutableClock clock = new MutableClock();
    final ChatAccessService access = new ChatAccessService(conversations, core, clock, 5000);
    final UUID conversation = UUID.randomUUID(), group = UUID.randomUUID(), user = UUID.randomUUID();

    void member(boolean active, Instant end) {
        when(conversations.findGroupId(conversation)).thenReturn(Optional.of(group));
        when(core.findGroupAccess(group, user)).thenReturn(Optional.of(
                new CoreChatAccessClient.AccessResponse(active, "open", end.atOffset(ZoneOffset.UTC))));
    }

    @Test void subscriptionSeedsGrantAndDeliveriesAvoidDatabaseAndCoreUntilExpiry() {
        member(true, clock.instant().plusSeconds(3600));
        assertThat(access.canAccess(conversation, user)).isTrue();
        for (int i = 0; i < 100; i++) { assertThat(access.canDeliver(conversation, user)).isTrue(); }
        verify(core).findGroupAccess(group, user);
        verify(conversations).findGroupId(conversation);
        clock.advance(Duration.ofSeconds(5));
        assertThat(access.canDeliver(conversation, user)).isTrue();
        verify(core, times(2)).findGroupAccess(group, user);
        verify(conversations).findGroupId(conversation);
    }

    @Test void leavingHasBoundedDelayAndCacheHitsDoNotExtendGrant() {
        member(true, clock.instant().plusSeconds(3600));
        assertThat(access.canDeliver(conversation, user)).isTrue();
        member(false, clock.instant().plusSeconds(3600));
        clock.advance(Duration.ofMillis(4999));
        assertThat(access.canDeliver(conversation, user)).isTrue();
        clock.advance(Duration.ofMillis(1));
        assertThat(access.canDeliver(conversation, user)).isFalse();
        verify(core, times(2)).findGroupAccess(group, user);
    }

    @Test void localChatDeadlineOverridesPermissionTtlWithoutWaitingForCore() {
        member(true, clock.instant().minus(Duration.ofHours(24)).plusSeconds(1));
        assertThat(access.canDeliver(conversation, user)).isTrue();
        clock.advance(Duration.ofSeconds(1));
        assertThat(access.canDeliver(conversation, user)).isFalse();
    }

    @Test void freshRestDenialInvalidatesExistingGrantImmediately() {
        member(true, clock.instant().plusSeconds(3600));
        assertThat(access.canDeliver(conversation, user)).isTrue();
        member(false, clock.instant().plusSeconds(3600));
        assertThat(access.canAccess(conversation, user)).isFalse();
        assertThat(access.canDeliver(conversation, user)).isFalse();
    }

    @Test void noStaleFallbackAfterCoreFailureAndNoCachedDenialAfterRejoining() {
        member(true, clock.instant().plusSeconds(3600));
        assertThat(access.canDeliver(conversation, user)).isTrue();
        clock.advance(Duration.ofSeconds(5));
        when(core.findGroupAccess(group, user)).thenReturn(Optional.empty());
        assertThat(access.canDeliver(conversation, user)).isFalse();
        member(true, clock.instant().plusSeconds(3600));
        assertThat(access.canDeliver(conversation, user)).isTrue();
    }

    @Test void permissionsAreIsolatedByUserAndConversation() {
        member(true, clock.instant().plusSeconds(3600));
        assertThat(access.canDeliver(conversation, user)).isTrue();
        assertThat(access.canDeliver(conversation, UUID.randomUUID())).isFalse();
        assertThat(access.canDeliver(UUID.randomUUID(), user)).isFalse();
    }

    @Test void zeroTtlChecksCoreForEveryDeliveryAndMappingCacheExpires() {
        var strict = new ChatAccessService(conversations, core, clock, 0);
        member(true, clock.instant().plusSeconds(3600));
        assertThat(strict.canDeliver(conversation, user)).isTrue();
        assertThat(strict.canDeliver(conversation, user)).isTrue();
        verify(core, times(2)).findGroupAccess(group, user);
        verify(conversations).findGroupId(conversation);
        clock.advance(Duration.ofSeconds(60));
        assertThat(strict.canDeliver(conversation, user)).isTrue();
        verify(conversations, times(2)).findGroupId(conversation);
    }

    @Test void concurrentDeliveriesShareOneRefresh() throws Exception {
        member(true, clock.instant().plusSeconds(3600));
        try (var workers = Executors.newFixedThreadPool(8)) {
            var start = new CountDownLatch(1);
            var results = new ArrayList<Future<Boolean>>();
            for (int i = 0; i < 8; i++) {
                results.add(workers.submit(() -> { start.await(); return access.canDeliver(conversation, user); }));
            }
            start.countDown();
            for (var result : results) { assertThat(result.get(3, TimeUnit.SECONDS)).isTrue(); }
        }
        verify(core).findGroupAccess(group, user);
        verify(conversations).findGroupId(conversation);
    }

    static class MutableClock extends Clock {
        private Instant now = Instant.parse("2026-11-16T12:00:00Z");
        void advance(Duration duration) { now = now.plus(duration); }
        @Override public ZoneId getZone() { return ZoneOffset.UTC; }
        @Override public Clock withZone(ZoneId zone) { return this; }
        @Override public Instant instant() { return now; }
    }
}
