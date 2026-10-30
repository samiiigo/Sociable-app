package com.sociable.service;

import com.sociable.dto.CreateEventGroupRequest;
import com.sociable.dto.EventGroupSummary;
import com.sociable.model.Event;
import com.sociable.repository.EventGroupRepository;
import com.sociable.repository.EventRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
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
class EventGroupServiceTest {
    @Mock EventGroupRepository groups;
    @Mock EventRepository events;
    @InjectMocks EventGroupService service;

    final UUID eventId = UUID.randomUUID();
    final UUID groupId = UUID.randomUUID();
    final UUID userId = UUID.randomUUID();
    final CreateEventGroupRequest request = new CreateEventGroupRequest(
            "Weekend Crew", "Meet before the event", BigDecimal.valueOf(4));

    @Test
    void createsGroupAndOwnerMembershipForValidRequest() {
        when(events.lockForParticipation(eventId)).thenReturn(Optional.of(upcomingEvent()));
        when(groups.lockRsvp(eventId, userId)).thenReturn(true);
        when(groups.insertGroup(eventId, userId, request)).thenReturn(groupId);

        assertThat(service.create(eventId, userId, request)).isEqualTo(new EventGroupSummary(
                groupId, eventId, request.name(), request.description(), 4, 1, "open",
                new EventGroupSummary.Membership("owner")));

        var order = inOrder(events, groups);
        order.verify(events).lockForParticipation(eventId);
        order.verify(groups).lockRsvp(eventId, userId);
        order.verify(groups).hasMembershipOrCreatedGroup(eventId, userId);
        order.verify(groups).insertGroup(eventId, userId, request);
        order.verify(groups).insertOwner(groupId, eventId, userId);
    }

    @ParameterizedTest
    @EnumSource(InvalidCreation.class)
    void rejectsInvalidCreationWithoutAddingOwner(InvalidCreation invalid) {
        switch (invalid) {
            case ENDED_EVENT -> when(events.lockForParticipation(eventId)).thenReturn(Optional.of(
                    Event.builder().endTime(OffsetDateTime.now().minusMinutes(1)).build()));
            case NO_RSVP -> when(events.lockForParticipation(eventId)).thenReturn(Optional.of(upcomingEvent()));
            case EXISTING_MEMBERSHIP -> {
                when(events.lockForParticipation(eventId)).thenReturn(Optional.of(upcomingEvent()));
                when(groups.lockRsvp(eventId, userId)).thenReturn(true);
                when(groups.hasMembershipOrCreatedGroup(eventId, userId)).thenReturn(true);
            }
            case DATABASE_CONFLICT -> {
                when(events.lockForParticipation(eventId)).thenReturn(Optional.of(upcomingEvent()));
                when(groups.lockRsvp(eventId, userId)).thenReturn(true);
                when(groups.insertGroup(eventId, userId, request))
                        .thenThrow(new DataIntegrityViolationException("duplicate group"));
            }
        }

        assertThatThrownBy(() -> service.create(eventId, userId, request))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        exception -> assertThat(exception.getStatusCode()).isEqualTo(HttpStatus.CONFLICT));
        verify(groups, never()).insertOwner(groupId, eventId, userId);
    }

    @Test
    void listsPublicGroupsForExistingEvent() {
        var first = new EventGroupSummary(UUID.randomUUID(), eventId, "Early Arrivals", null,
                5, 2, "open", null);
        var second = new EventGroupSummary(UUID.randomUUID(), eventId, "Front Row", "Meet outside",
                3, 3, "full", null);
        when(events.existsById(eventId)).thenReturn(true);
        when(groups.findByEvent(eventId, userId)).thenReturn(List.of(first, second));

        assertThat(service.getEventGroups(eventId, userId)).containsExactly(first, second);
        verify(groups).findByEvent(eventId, userId);
    }

    @Test
    void missingEventCannotBeListed() {
        when(events.existsById(eventId)).thenReturn(false);

        assertNotFound(() -> service.getEventGroups(eventId, userId));
        verifyNoInteractions(groups);
    }

    @Test
    void missingEventCannotHaveGroupCreated() {
        when(events.lockForParticipation(eventId)).thenReturn(Optional.empty());

        assertNotFound(() -> service.create(eventId, userId, request));
        verifyNoInteractions(groups);
    }

    private Event upcomingEvent() {
        return Event.builder().endTime(OffsetDateTime.now().plusDays(1)).build();
    }

    private void assertNotFound(Runnable action) {
        assertThatThrownBy(action::run)
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        exception -> assertThat(exception.getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND));
    }

    private enum InvalidCreation {
        ENDED_EVENT,
        NO_RSVP,
        EXISTING_MEMBERSHIP,
        DATABASE_CONFLICT
    }
}
