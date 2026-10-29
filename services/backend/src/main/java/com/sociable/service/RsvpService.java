package com.sociable.service;

import com.sociable.dto.RsvpPage;
import com.sociable.dto.RsvpCount;
import com.sociable.dto.RsvpStatus;
import com.sociable.model.Event;
import com.sociable.repository.EventRepository;
import com.sociable.repository.ProfileRepository;
import com.sociable.repository.RsvpRepository;
import com.sociable.service.rsvp.RsvpChanged;
import com.sociable.service.rsvp.RsvpPolicy;
import lombok.RequiredArgsConstructor;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class RsvpService {
    private final RsvpRepository rsvpRepository;
    private final EventRepository eventRepository;
    private final ProfileRepository profileRepository;
    private final List<RsvpPolicy> policies;
    private final ApplicationEventPublisher eventPublisher;

    public Map<UUID, Long> getCounts() {
        return rsvpRepository.countByEvent().stream()
                .collect(Collectors.toMap(RsvpCount::eventId, RsvpCount::total));
    }

    public List<UUID> getMine(UUID userId) {
        return rsvpRepository.findEventIdsByUserId(userId);
    }

    @Transactional
    public void rsvp(UUID eventId, UUID userId) {
        Event event = lockEvent(eventId);
        // Retrying an existing RSVP remains successful even after the event ends.
        if (rsvpRepository.existsByEventIdAndUserId(eventId, userId)) {
            return;
        }
        if (!profileRepository.existsById(userId)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Profile is required to RSVP");
        }
        policies.forEach(policy -> policy.validate(event, userId));
        if (rsvpRepository.insertIfAbsent(eventId, userId) > 0) {
            eventPublisher.publishEvent(new RsvpChanged(eventId, userId, true));
        }
    }

    @Transactional
    public void cancelRsvp(UUID eventId, UUID userId) {
        lockEvent(eventId);
        // Publish before DELETE so group cleanup can read group_id on the RSVP row.
        if (!rsvpRepository.existsByEventIdAndUserId(eventId, userId)) {
            return;
        }
        eventPublisher.publishEvent(new RsvpChanged(eventId, userId, false));
        rsvpRepository.deleteRsvp(eventId, userId);
    }

    public RsvpStatus getStatus(UUID eventId, UUID userId) {
        requireEvent(eventId);
        return new RsvpStatus(eventId, rsvpRepository.existsByEventIdAndUserId(eventId, userId));
    }

    public RsvpPage getAttendees(UUID eventId, int page, int size) {
        if (page < 0 || size < 1 || size > 100 || (long) page * size > Integer.MAX_VALUE) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "page must be non-negative, size must be between 1 and 100, and offset must not exceed 2147483647");
        }
        requireEvent(eventId);
        var attendees = rsvpRepository.findAttendees(eventId, PageRequest.of(page, size));
        return new RsvpPage(attendees.getContent(), page, size, attendees.getTotalElements());
    }

    private Event requireEvent(UUID eventId) {
        return eventRepository.findById(eventId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Event not found"));
    }

    private Event lockEvent(UUID eventId) {
        return eventRepository.lockForParticipation(eventId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Event not found"));
    }
}
