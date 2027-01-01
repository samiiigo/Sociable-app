package com.sociable.service;

import com.sociable.dto.CreateEventRequest;
import com.sociable.dto.EventCluster;
import com.sociable.model.Event;
import com.sociable.repository.EventRepository;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;

import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Service
public class EventService {

    /** The saved event, and whether it was inserted (true) or an existing one was updated (false). */
    public record SaveResult(Event event, boolean created) {}

    private final EventRepository eventRepository;
    private final double clusterCellPixels;
    public EventService(
            EventRepository eventRepository,
            @Value("${app.events.clustering.cell-pixels:60}") double clusterCellPixels) {
        this.eventRepository = eventRepository;
        this.clusterCellPixels = clusterCellPixels;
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

    public List<EventCluster> getEventClusters(
            String city,
            String category,
            double minLatitude,
            double minLongitude,
            double maxLatitude,
            double maxLongitude,
            int zoom,
            Pageable pageable) {
        double worldWidthMeters = 40075016.68557849;
        double gridSizeMeters = worldWidthMeters * clusterCellPixels
                / (256.0 * Math.pow(2, zoom));

        return eventRepository.findClusters(
                        city,
                        category,
                        minLatitude,
                        minLongitude,
                        maxLatitude,
                        maxLongitude,
                        gridSizeMeters,
                        pageable)
                .stream()
                .map(row -> new EventCluster(
                        ((Number) row[0]).doubleValue(),
                        ((Number) row[1]).doubleValue(),
                        ((Number) row[2]).longValue(),
                        row.length > 3 && row[3] != null
                                ? parseClusterEventIds(row[3].toString())
                                : List.of()))
                .toList();
    }

    private static List<UUID> parseClusterEventIds(String value) {
        return java.util.Arrays.stream(value.split(","))
                .map(String::trim)
                .flatMap(token -> {
                    try {
                        UUID id = UUID.fromString(token);
                        return id.toString().equalsIgnoreCase(token)
                                ? java.util.stream.Stream.of(id) : java.util.stream.Stream.<UUID>empty();
                    } catch (IllegalArgumentException invalidId) {
                        // A bad member must not prevent other clusters from loading.
                        return java.util.stream.Stream.<UUID>empty();
                    }
                })
                .distinct()
                .toList();
    }

    public Optional<Event> getEventById(UUID id) {
        return eventRepository.findById(id);
    }

    /**
     * Insert the event, or update the existing one with the same externalSourceId.
     * Posting the same scraped event twice leaves one row, so retries and re-scrapes are safe.
     * Not @Transactional on purpose: each repository call commits on its own, so a lost
     * insert race can be retried as an update.
     */
    public SaveResult saveEvent(CreateEventRequest request) {
        String key = request.externalSourceId() == null || request.externalSourceId().isBlank()
                ? null
                : request.externalSourceId().trim();

        if (key == null) {
            return new SaveResult(eventRepository.save(apply(new Event(), request, null)), true);
        }

        Optional<Event> existing = eventRepository.findByExternalSourceId(key);
        if (existing.isPresent()) {
            return new SaveResult(update(existing.get(), request, key), false);
        }

        try {
            return new SaveResult(eventRepository.saveAndFlush(apply(new Event(), request, key)), true);
        } catch (DataIntegrityViolationException race) {
            // Another request inserted the same key between our lookup and insert: the unique constraint won.
            Event winner = eventRepository.findByExternalSourceId(key).orElseThrow(() -> race);
            return new SaveResult(update(winner, request, key), false);
        }
    }

    private Event update(Event event, CreateEventRequest request, String key) {
        apply(event, request, key);
        event.setUpdatedAt(OffsetDateTime.now(ZoneOffset.UTC));
        return eventRepository.save(event);
    }

    private static Event apply(Event event, CreateEventRequest request, String key) {
        // A temporary geocoder/cache failure on a re-scrape must not erase a known location.
        boolean preserveLocation = request.latitude() == null && request.longitude() == null
                && java.util.Objects.equals(event.getVenue(), request.venue())
                && java.util.Objects.equals(event.getCity(), request.city());
        event.setTitle(request.title());
        event.setDescription(request.description());
        event.setVenue(request.venue());
        event.setCity(request.city());
        event.setTags(request.tags());
        event.setHost(request.host());
        event.setEventDate(request.eventDate());
        if (!preserveLocation) {
            event.setLatitude(request.latitude());
            event.setLongitude(request.longitude());
        }
        event.setStartTime(request.startTime());
        event.setEndTime(request.endTime());
        event.setCategory(request.category());
        event.setImageUrl(request.imageUrl());
        event.setSourceLink(request.sourceLink());
        event.setAttendeeCount(request.attendeeCount());
        event.setAttendees(request.attendees());
        event.setExternalSourceId(key);
        return event;
    }
}
