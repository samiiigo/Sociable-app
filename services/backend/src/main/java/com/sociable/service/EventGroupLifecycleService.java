package com.sociable.service;

import com.sociable.dto.EventGroupMember;
import com.sociable.dto.EventGroupSummary;
import com.sociable.repository.EventGroupRepository;
import com.sociable.repository.EventRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class EventGroupLifecycleService {
    private final EventGroupRepository groups;
    private final EventRepository events;

    public List<EventGroupSummary> mine(UUID userId) {
        return groups.findMine(userId);
    }

    public List<EventGroupMember> members(UUID groupId, UUID userId) {
        if (groups.findEventId(groupId).isEmpty()) {
            throw notFound();
        }
        if (groups.findRole(groupId, userId).isEmpty()) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN, "Join this group before viewing its members");
        }
        return groups.findMembers(groupId);
    }

    @Transactional
    public void leave(UUID groupId, UUID userId) {
        UUID eventId = lockMembership(groupId, userId);
        if (groups.findRole(groupId, userId).isEmpty()) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You are not a member of this group");
        }
        groups.removeMembership(eventId, userId);
    }

    @Transactional
    public void delete(UUID groupId, UUID userId) {
        lockMembership(groupId, userId);
        if (!groups.findRole(groupId, userId).filter("owner"::equals).isPresent()) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only the current admin can delete this group");
        }
        groups.clearGroupMemberships(groupId);
        if (groups.deleteIfEmpty(groupId) != 1) {
            throw new IllegalStateException("Expected to delete the empty group");
        }
    }

    private UUID lockMembership(UUID groupId, UUID userId) {
        UUID eventId = groups.findEventId(groupId).orElseThrow(this::notFound);
        events.lockForParticipation(eventId).orElseThrow(this::notFound);
        groups.lockRsvp(eventId, userId);
        groups.lockJoinTarget(groupId, eventId).orElseThrow(this::notFound);
        return eventId;
    }

    private ResponseStatusException notFound() {
        return new ResponseStatusException(HttpStatus.NOT_FOUND, "Group or event not found");
    }
}
