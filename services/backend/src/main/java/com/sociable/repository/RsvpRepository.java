package com.sociable.repository;

import com.sociable.dto.RsvpAttendee;
import com.sociable.dto.RsvpCount;
import com.sociable.model.EventRsvp;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.Repository;
import org.springframework.data.repository.query.Param;

import java.util.UUID;
import java.util.List;

public interface RsvpRepository extends Repository<EventRsvp, UUID> {
    @Query("SELECT new com.sociable.dto.RsvpCount(r.eventId, COUNT(r)) FROM EventRsvp r GROUP BY r.eventId")
    List<RsvpCount> countByEvent();

    boolean existsByEventIdAndUserId(UUID eventId, UUID userId);

    @Query("SELECT r.eventId FROM EventRsvp r WHERE r.userId = :userId ORDER BY r.createdAt DESC")
    List<UUID> findEventIdsByUserId(@Param("userId") UUID userId);

    // A database-enforced conflict target makes concurrent retries idempotent.
    @Modifying
    @Query(value = """
            INSERT INTO public.event_rsvps (event_id, user_id)
            VALUES (:eventId, :userId)
            ON CONFLICT (event_id, user_id) DO NOTHING
            """, nativeQuery = true)
    int insertIfAbsent(@Param("eventId") UUID eventId, @Param("userId") UUID userId);

    @Modifying
    @Query(value = """
            DELETE FROM public.event_rsvps WHERE event_id = :eventId AND user_id = :userId
            """, nativeQuery = true)
    int deleteRsvp(@Param("eventId") UUID eventId, @Param("userId") UUID userId);

    @Query(value = """
            SELECT new com.sociable.dto.RsvpAttendee(
                p.id, p.username, p.firstName, p.lastName, p.avatarUrl, r.createdAt)
            FROM EventRsvp r JOIN Profile p ON p.id = r.userId
            WHERE r.eventId = :eventId
            ORDER BY r.createdAt ASC, r.id ASC
            """, countQuery = "SELECT COUNT(r) FROM EventRsvp r WHERE r.eventId = :eventId")
    Page<RsvpAttendee> findAttendees(@Param("eventId") UUID eventId, Pageable pageable);
}
