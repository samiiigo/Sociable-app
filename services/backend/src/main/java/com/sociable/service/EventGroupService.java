package com.sociable.service;

import com.sociable.dto.CreateEventGroupRequest;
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
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class EventGroupService {
    private final EventGroupRepository groups;
    private final EventRepository events;

    public List<EventGroupSummary> getEventGroups(UUID eventId, UUID viewerId) {
        if (!events.existsById(eventId)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Event not found");
        }
        return groups.findByEvent(eventId, viewerId);
    }

    @Transactional
    public EventGroupSummary create(UUID eventId, UUID userId, CreateEventGroupRequest request) {
        var event = events.findById(eventId).orElseThrow(() ->
                new ResponseStatusException(HttpStatus.NOT_FOUND, "Event not found"));
        if (event.getEndTime() != null && !event.getEndTime().isAfter(OffsetDateTime.now())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Event has ended");
        }
        // Serializes duplicate creates and coordinates with the existing RSVP DELETE.
        if (!groups.lockRsvp(eventId, userId)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "RSVP to this event before creating a group");
        }
        if (groups.hasMembershipOrCreatedGroup(eventId, userId)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "You already belong to or created a group for this event");
        }
        try {
            UUID id = groups.insertGroup(eventId, userId, request);
            groups.insertOwner(id, eventId, userId);
            return new EventGroupSummary(id, eventId, request.name(), request.description(),
                    request.maxMembers().intValueExact(), 1, "open", new EventGroupSummary.Membership("owner"));
        } catch (DataIntegrityViolationException exception) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Group could not be created. Refresh the event and try again.");
        }
    }
}
