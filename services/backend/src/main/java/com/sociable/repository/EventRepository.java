package com.sociable.repository;

import com.sociable.model.Event;
import jakarta.persistence.LockModeType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;
import java.util.UUID;

public interface EventRepository extends JpaRepository<Event, UUID> {

    @Query("""
            SELECT e FROM Event e
            WHERE (:city IS NULL OR e.city = :city)
              AND (:category IS NULL OR e.category = :category)
            ORDER BY e.eventDate ASC, e.startTime ASC, e.id ASC
            """)
    Page<Event> findByFilters(
            @Param("city") String city,
            @Param("category") String category,
            Pageable pageable);

    Optional<Event> findByExternalSourceId(String externalSourceId);

    /** Lock before RSVP/group rows because ownership transfer updates another user's RSVP. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select e from Event e where e.id = :id")
    Optional<Event> lockForParticipation(@Param("id") UUID id);
}
