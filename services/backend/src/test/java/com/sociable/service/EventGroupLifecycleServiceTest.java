package com.sociable.service;

import com.sociable.dto.EventGroupMember;
import com.sociable.dto.EventGroupSummary;
import com.sociable.model.Event;
import com.sociable.repository.EventGroupRepository;
import com.sociable.repository.EventRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class EventGroupLifecycleServiceTest {
    @Mock EventGroupRepository groups;
    @Mock EventRepository events;
    @InjectMocks EventGroupLifecycleService service;

    final UUID eventId = UUID.randomUUID();
    final UUID groupId = UUID.randomUUID();
    final UUID userId = UUID.randomUUID();

    @Test
    void loadsJoinedGroupsForCurrentUser() {
        var first = summary(groupId, "Weekend Crew", "owner");
        var second = summary(UUID.randomUUID(), "Front Row", "member");
        when(groups.findMine(userId)).thenReturn(List.of(first, second));

        assertThat(service.mine(userId)).containsExactly(first, second);
        verify(groups).findMine(userId);
        verifyNoInteractions(events);
    }

    @Test
    void returnsMembersToCurrentGroupMember() {
        var owner = member(UUID.randomUUID(), "owner", "alex");
        var viewer = member(userId, "member", "sam");
        when(groups.findEventId(groupId)).thenReturn(Optional.of(eventId));
        when(groups.findRole(groupId, userId)).thenReturn(Optional.of("member"));
        when(groups.findMembers(groupId)).thenReturn(List.of(owner, viewer));

        assertThat(service.members(groupId, userId)).containsExactly(owner, viewer);

        var order = inOrder(groups);
        order.verify(groups).findEventId(groupId);
        order.verify(groups).findRole(groupId, userId);
        order.verify(groups).findMembers(groupId);
    }

    @Test
    void missingGroupCannotLoadMembers() {
        when(groups.findEventId(groupId)).thenReturn(Optional.empty());

        assertStatus(HttpStatus.NOT_FOUND, () -> service.members(groupId, userId));
        verify(groups, never()).findRole(groupId, userId);
        verify(groups, never()).findMembers(groupId);
    }

    @Test
    void nonMemberCannotLoadMembers() {
        when(groups.findEventId(groupId)).thenReturn(Optional.of(eventId));
        when(groups.findRole(groupId, userId)).thenReturn(Optional.empty());

        assertStatus(HttpStatus.FORBIDDEN, () -> service.members(groupId, userId));
        verify(groups, never()).findMembers(groupId);
    }

    @Test
    void leavesGroupAfterLockingMembership() {
        allowLockedMembership("member");

        service.leave(groupId, userId);

        var order = inOrder(groups, events);
        order.verify(groups).findEventId(groupId);
        order.verify(events).lockForParticipation(eventId);
        order.verify(groups).lockRsvp(eventId, userId);
        order.verify(groups).lockJoinTarget(groupId, eventId);
        order.verify(groups).findRole(groupId, userId);
        order.verify(groups).removeMembership(eventId, userId);
    }

    @Test
    void missingGroupCannotBeLeft() {
        when(groups.findEventId(groupId)).thenReturn(Optional.empty());

        assertStatus(HttpStatus.NOT_FOUND, () -> service.leave(groupId, userId));
        verifyNoInteractions(events);
        verify(groups, never()).removeMembership(eventId, userId);
    }

    @Test
    void nonMemberCannotLeaveGroup() {
        allowLockedMembership(null);

        assertStatus(HttpStatus.FORBIDDEN, () -> service.leave(groupId, userId));
        verify(groups, never()).removeMembership(eventId, userId);
    }

    private void allowLockedMembership(String role) {
        when(groups.findEventId(groupId)).thenReturn(Optional.of(eventId));
        when(events.lockForParticipation(eventId)).thenReturn(Optional.of(Event.builder().id(eventId).build()));
        when(groups.lockRsvp(eventId, userId)).thenReturn(true);
        when(groups.lockJoinTarget(groupId, eventId)).thenReturn(Optional.of(
                new EventGroupRepository.JoinTarget(groupId, eventId, 4, "open")));
        when(groups.findRole(groupId, userId)).thenReturn(Optional.ofNullable(role));
    }

    private EventGroupSummary summary(UUID id, String name, String role) {
        return new EventGroupSummary(id, eventId, name, null, 4, 2, "open",
                new EventGroupSummary.Membership(role));
    }

    private EventGroupMember member(UUID id, String role, String username) {
        return new EventGroupMember(id, username, null, null, null, role, OffsetDateTime.now());
    }

    private void assertStatus(HttpStatus status, Runnable action) {
        assertThatThrownBy(action::run)
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        exception -> assertThat(exception.getStatusCode()).isEqualTo(status));
    }
}
