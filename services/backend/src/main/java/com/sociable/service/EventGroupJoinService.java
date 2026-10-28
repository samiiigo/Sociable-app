package com.sociable.service;

import com.sociable.dto.EventGroupSummary;
import com.sociable.repository.EventGroupRepository;
import com.sociable.repository.EventRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.OffsetDateTime;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class EventGroupJoinService {
    private final EventGroupRepository groups;
    private final EventRepository events;

    @Transactional
    public EventGroupSummary join(UUID groupId, UUID userId) {
        UUID eventId = groups.findEventId(groupId).orElseThrow(this::notFound);
        // Same lock order as creation/cancellation: RSVP first, then group.
        // Serializes one user's joins across groups, and each group's last available spot.
        if (!groups.lockRsvp(eventId, userId)) {
            throw conflict("RSVP to this event before joining a group");
        }
        var target = groups.lockJoinTarget(groupId, eventId).orElseThrow(this::notFound);
        var existing = groups.findActiveGroup(eventId, userId);
        if (existing.isPresent()) {
            if (!existing.get().equals(groupId)) throw conflict("You already belong to a group for this event");
            return summary(eventId, groupId, userId); // Retry succeeds without counting twice.
        }
        var event = events.findById(eventId).orElseThrow(this::notFound);
        if (event.getEndTime() != null && !event.getEndTime().isAfter(OffsetDateTime.now())) {
            throw conflict("Event has ended");
        }
        if (!"open".equals(target.status())) {
            throw conflict("This group is full or no longer accepting members");
        }
        int count = groups.countActiveMembers(groupId);
        if (count >= target.maxMembers()) throw conflict("This group is full");
        try {
            groups.insertMember(groupId, eventId, userId);
            int updatedCount = count + 1;
            groups.updateMemberCount(groupId, updatedCount,
                    updatedCount >= target.maxMembers() ? "full" : "open");
            return summary(eventId, groupId, userId);
        } catch (DataIntegrityViolationException exception) {
            throw conflict("Could not join this group. Refresh groups and try again.");
        }
    }

    private EventGroupSummary summary(UUID eventId, UUID groupId, UUID userId) {
        return groups.findByEvent(eventId, userId).stream().filter(group -> group.id().equals(groupId))
                .findFirst().orElseThrow(this::notFound);
    }

    private ResponseStatusException conflict(String message) {
        return new ResponseStatusException(HttpStatus.CONFLICT, message);
    }

    private ResponseStatusException notFound() {
        return new ResponseStatusException(HttpStatus.NOT_FOUND, "Group or event not found");
    }
}
