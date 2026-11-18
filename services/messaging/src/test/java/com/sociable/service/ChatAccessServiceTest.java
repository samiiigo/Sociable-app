package com.sociable.service;

import com.sociable.repository.ConversationRepository;
import org.junit.jupiter.api.Test;
import java.time.*;
import java.util.*;
import static org.assertj.core.api.Assertions.*;
import static org.mockito.Mockito.*;

class ChatAccessServiceTest {
    final CoreChatAccessClient core = mock(CoreChatAccessClient.class);
    final ConversationRepository repository = mock(ConversationRepository.class);
    final Instant now = Instant.parse("2026-11-12T12:00:00Z");
    final ChatAccessService service = new ChatAccessService(repository, core, Clock.fixed(now, ZoneOffset.UTC));
    final UUID conversation = UUID.randomUUID(), group = UUID.randomUUID(), user = UUID.randomUUID();
    private void record(boolean member, String status, Instant end) {
        when(repository.findGroupId(conversation)).thenReturn(Optional.of(group));
        when(core.findGroupAccess(group, user)).thenReturn(Optional.of(new CoreChatAccessClient.AccessResponse(
                member, status, end == null ? null : end.atOffset(ZoneOffset.UTC))));
    }
    @Test void allowsCurrentMembersUntilExactlyTwentyFourHoursAfterEnd() {
        record(true, "closed", now.minusSeconds(86400).plusSeconds(1));
        assertThat(service.canAccess(conversation, user)).isTrue();
        record(true, "closed", now.minusSeconds(86400));
        assertThat(service.canAccess(conversation, user)).isFalse();
        record(true, "open", now.plusSeconds(3600));
        assertThat(service.canAccess(conversation, user)).isTrue();
    }
    @Test void deniesNonmembersCancelledUnknownAndMissingEndTime() {
        record(false, "open", now.plusSeconds(3600));
        assertThat(service.canAccess(conversation, user)).isFalse();
        record(true, "cancelled", now.plusSeconds(3600));
        assertThat(service.canAccess(conversation, user)).isFalse();
        record(true, "open", null);
        assertThat(service.canAccess(conversation, user)).isFalse();
        when(repository.findGroupId(conversation)).thenReturn(Optional.empty());
        assertThat(service.canAccess(conversation, user)).isFalse();
    }
    @Test void checksFreshMembershipOnEveryRequest() {
        record(true, "open", now.plusSeconds(3600));
        assertThat(service.canAccess(conversation, user)).isTrue();
        record(false, "open", now.plusSeconds(3600));
        assertThat(service.canAccess(conversation, user)).isFalse();
        verify(core, times(2)).findGroupAccess(group, user);
    }
    @Test void authorizesGroupBeforeConversationCreation() {
        record(true, "open", now.plusSeconds(3600));
        assertThat(service.canAccessGroup(group, user)).isTrue();
        verifyNoInteractions(repository);
    }

    @Test void databaseAndCoreFailuresDenyAccess() {
        when(repository.findGroupId(conversation)).thenThrow(new IllegalStateException());
        assertThat(service.canAccess(conversation, user)).isFalse();
        when(core.findGroupAccess(group, user)).thenThrow(new IllegalStateException());
        assertThat(service.canAccessGroup(group, user)).isFalse();
    }
    @Test void deniesUnrecognizedAndMissingGroupStatuses() {
        record(true, "unexpected", now.plusSeconds(3600));
        assertThat(service.canAccess(conversation, user)).isFalse();
        record(true, null, now.plusSeconds(3600));
        assertThat(service.canAccess(conversation, user)).isFalse();
        record(true, "full", now.plusSeconds(3600));
        assertThat(service.canAccess(conversation, user)).isTrue();
    }
}
