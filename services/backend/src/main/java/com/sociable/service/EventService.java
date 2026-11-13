package com.sociable.service;

import com.sociable.dto.CreateEventRequest;
import com.sociable.model.Event;
import com.sociable.repository.EventRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;

import java.util.Optional;
import java.util.UUID;

@Service
public class EventService {

    private final EventRepository eventRepository;

    public EventService(EventRepository eventRepository) {
        this.eventRepository = eventRepository;
    }

    public Page<Event> getEvents(String city, String category, Pageable pageable) {
        return eventRepository.findByFilters(city, category, pageable);
    }

    public Page<Event> getEvents(
            String city,
            String category,
            double minLatitude,
            double minLongitude,
            double maxLatitude,
            double maxLongitude,
            Pageable pageable) {
        return eventRepository.findByViewport(
                city,
                category,
                minLatitude,
                minLongitude,
                maxLatitude,
                maxLongitude,
                pageable);
    }

    public Optional<Event> getEventById(UUID id) {
        return eventRepository.findById(id);
    }

    public Event createEvent(CreateEventRequest request) {
        Event event = Event.builder()
                .title(request.title())
                .description(request.description())
                .venue(request.venue())
                .city(request.city())
                .tags(request.tags())
                .host(request.host())
                .eventDate(request.eventDate())
                .latitude(request.latitude())
                .longitude(request.longitude())
                .startTime(request.startTime())
                .endTime(request.endTime())
                .category(request.category())
                .imageUrl(request.imageUrl())
                .sourceLink(request.sourceLink())
                .attendeeCount(request.attendeeCount())
                .attendees(request.attendees())
                .externalSourceId(request.externalSourceId())
                .build();
        return eventRepository.save(event);
    }
}
