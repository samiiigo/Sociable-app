package com.sociable.service;

import com.sociable.dto.EventGroupSummary;
import com.sociable.model.Event;
import com.sociable.repository.EventGroupRepository;
import com.sociable.repository.EventRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class EventGroupJoinServiceTest {
    @Mock EventGroupRepository groups;
    @Mock EventRepository events;
    @InjectMocks EventGroupJoinService service;
    final UUID eventId = UUID.randomUUID(), groupId = UUID.randomUUID(), userId = UUID.randomUUID();

    void target(String status) {
        when(groups.findEventId(groupId)).thenReturn(Optional.of(eventId));
        when(groups.lockRsvp(eventId, userId)).thenReturn(true);
        when(groups.lockJoinTarget(groupId, eventId)).thenReturn(Optional.of(
                new EventGroupRepository.JoinTarget(groupId, eventId, 3, status)));
    }

    void upcoming() {
        when(events.lockForParticipation(eventId)).thenReturn(Optional.of(Event.builder()
                .endTime(OffsetDateTime.now().plusDays(1)).build()));
    }

    EventGroupSummary summary(String role, int count, String status) {
        var result = new EventGroupSummary(groupId, eventId, "Meetup", null, 3, count, status,
                new EventGroupSummary.Membership(role));
        when(groups.findByEvent(eventId, userId)).thenReturn(List.of(result));
        return result;
    }

    @ParameterizedTest
    @ValueSource(ints = {1, 2})
    void joinsUnderLocksAndMarksLastSpotFull(int count) {
        target("open"); upcoming();
        when(groups.countActiveMembers(groupId)).thenReturn(count);
        String status = count == 2 ? "full" : "open";
        var expected = summary("member", count + 1, status);
        assertThat(service.join(groupId, userId)).isEqualTo(expected);
        var order = inOrder(events, groups);
        order.verify(events).lockForParticipation(eventId);
        order.verify(groups).lockRsvp(eventId, userId);
        order.verify(groups).lockJoinTarget(groupId, eventId);
        order.verify(groups).findActiveGroup(eventId, userId);
        order.verify(groups).countActiveMembers(groupId);
        order.verify(groups).insertMember(groupId, eventId, userId);
        order.verify(groups).updateMemberCount(groupId, count + 1, status);
    }

    @Test
    void requiresRsvp() {
        upcoming();
        when(groups.findEventId(groupId)).thenReturn(Optional.of(eventId));
        conflict();
        verify(groups, never()).lockJoinTarget(any(), any());
    }

    @Test
    void missingGroupIs404() {
        assertThatThrownBy(() -> service.join(groupId, userId))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        ex -> assertThat(ex.getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND));
        verify(groups, never()).insertMember(any(), any(), any());
    }

    @Test
    void missingEventIs404() {
        when(groups.findEventId(groupId)).thenReturn(Optional.of(eventId));
        when(events.lockForParticipation(eventId)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.join(groupId, userId))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        ex -> assertThat(ex.getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND));
        verify(groups, never()).lockRsvp(any(), any());
        verify(groups, never()).insertMember(any(), any(), any());
        verify(groups, never()).updateMemberCount(any(), anyInt(), any());
    }

    @Test
    void forbidsMembershipInAnotherGroup() {
        target("open"); upcoming();
        when(groups.findActiveGroup(eventId, userId)).thenReturn(Optional.of(UUID.randomUUID()));
        conflict();
        verify(events).lockForParticipation(eventId);
    }

    @ParameterizedTest
    @ValueSource(strings = {"owner", "member"})
    void repeatedJoinKeepsRoleAndCountEvenWhenFull(String role) {
        target("full"); upcoming();
        when(groups.findActiveGroup(eventId, userId)).thenReturn(Optional.of(groupId));
        var expected = summary(role, 3, "full");
        assertThat(service.join(groupId, userId)).isEqualTo(expected);
        verify(groups, never()).insertMember(any(), any(), any());
        verify(groups, never()).updateMemberCount(any(), anyInt(), any());
        verify(events).lockForParticipation(eventId);
    }

    @ParameterizedTest
    @ValueSource(strings = {"full", "closed", "cancelled"})
    void rejectsUnavailableGroup(String status) {
        target(status); upcoming(); conflict();
    }

    @Test
    void checksActualMembershipCountEvenIfStatusSaysOpen() {
        target("open"); upcoming();
        when(groups.countActiveMembers(groupId)).thenReturn(3);
        conflict();
    }

    @Test
    void databaseConflictDuringInsertReturns409WithoutUpdatingCount() {
        target("open"); upcoming();
        when(groups.countActiveMembers(groupId)).thenReturn(1);
        doThrow(new DataIntegrityViolationException("duplicate membership"))
                .when(groups).insertMember(groupId, eventId, userId);

        assertThatThrownBy(() -> service.join(groupId, userId))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        ex -> assertThat(ex.getStatusCode()).isEqualTo(HttpStatus.CONFLICT));
        verify(groups).insertMember(groupId, eventId, userId);
        verify(groups, never()).updateMemberCount(any(), anyInt(), any());
    }

    @Test
    void rejectsEndedEvent() {
        target("open");
        when(events.lockForParticipation(eventId)).thenReturn(Optional.of(Event.builder()
                .endTime(OffsetDateTime.now().minusSeconds(1)).build()));
        conflict();
    }

    private void conflict() {
        assertThatThrownBy(() -> service.join(groupId, userId))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        ex -> assertThat(ex.getStatusCode()).isEqualTo(HttpStatus.CONFLICT));
        verify(groups, never()).insertMember(any(), any(), any());
        verify(groups, never()).updateMemberCount(any(), anyInt(), any());
    }
}
