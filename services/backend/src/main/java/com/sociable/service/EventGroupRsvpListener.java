package com.sociable.service;

import com.sociable.repository.EventGroupRepository;
import com.sociable.service.rsvp.RsvpChanged;
import lombok.RequiredArgsConstructor;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/** Group cleanup extends RSVP through its existing event, without changing RsvpService. */
@Component
@RequiredArgsConstructor
public class EventGroupRsvpListener {
    private final EventGroupRepository groups;

    @EventListener
    @Transactional(propagation = Propagation.MANDATORY)
    public void onRsvpChanged(RsvpChanged change) {
        if (!change.going()) groups.removeMembership(change.eventId(), change.userId());
    }
}
