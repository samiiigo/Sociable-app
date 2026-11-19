package com.sociable.repository;

import com.sociable.model.Event;
import jakarta.persistence.LockModeType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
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

    @Query(value = """
            SELECT *
            FROM events e
            WHERE (:city IS NULL OR e.city = :city)
              AND (:category IS NULL OR e.category = :category)
              AND e.location IS NOT NULL
              AND (
                    (
                        :minLongitude <= :maxLongitude
                        AND e.location && ST_MakeEnvelope(
                            :minLongitude, :minLatitude, :maxLongitude, :maxLatitude, 4326
                        )
                    )
                    OR (
                        :minLongitude > :maxLongitude
                        AND (
                            ST_Y(e.location) BETWEEN :minLatitude AND :maxLatitude
                            AND (
                                ST_X(e.location) >= :minLongitude
                                OR ST_X(e.location) <= :maxLongitude
                            )
                        )
                    )
                  )
            ORDER BY e.event_date ASC, e.start_time ASC, e.id ASC
            """,
            countQuery = """
            SELECT COUNT(*)
            FROM events e
            WHERE (:city IS NULL OR e.city = :city)
              AND (:category IS NULL OR e.category = :category)
              AND e.location IS NOT NULL
              AND (
                    (
                        :minLongitude <= :maxLongitude
                        AND e.location && ST_MakeEnvelope(
                            :minLongitude, :minLatitude, :maxLongitude, :maxLatitude, 4326
                        )
                    )
                    OR (
                        :minLongitude > :maxLongitude
                        AND (
                            ST_Y(e.location) BETWEEN :minLatitude AND :maxLatitude
                            AND (
                                ST_X(e.location) >= :minLongitude
                                OR ST_X(e.location) <= :maxLongitude
                            )
                        )
                    )
                  )
            """,
            nativeQuery = true)
    Page<Event> findByViewport(
            @Param("city") String city,
            @Param("category") String category,
            @Param("minLatitude") double minLatitude,
            @Param("minLongitude") double minLongitude,
            @Param("maxLatitude") double maxLatitude,
            @Param("maxLongitude") double maxLongitude,
            Pageable pageable);

    @Query(value = """
            SELECT
                ST_Y(ST_Transform(ST_Centroid(ST_Collect(clustered.projected_location)), 4326))
                    AS latitude,
                ST_X(ST_Transform(ST_Centroid(ST_Collect(clustered.projected_location)), 4326))
                    AS longitude,
                COUNT(*) AS event_count,
                string_agg(CAST(clustered.id AS text), ',' ORDER BY clustered.id) AS event_ids
            FROM (
                SELECT
                    e.id,
                    ST_Transform(e.location, 3857) AS projected_location,
                    ST_SnapToGrid(
                        ST_Transform(e.location, 3857),
                        :gridSizeMeters
                    ) AS grid_cell
                FROM events e
                WHERE (:city IS NULL OR e.city = :city)
                  AND (:category IS NULL OR e.category = :category)
                  AND e.location IS NOT NULL
                  AND (
                        (
                            :minLongitude <= :maxLongitude
                            AND e.location && ST_MakeEnvelope(
                                :minLongitude, :minLatitude, :maxLongitude, :maxLatitude, 4326
                            )
                        )
                        OR (
                            :minLongitude > :maxLongitude
                            AND ST_Y(e.location) BETWEEN :minLatitude AND :maxLatitude
                            AND (
                                ST_X(e.location) >= :minLongitude
                                OR ST_X(e.location) <= :maxLongitude
                            )
                        )
                      )
            ) clustered
            GROUP BY clustered.grid_cell
            ORDER BY event_count DESC, latitude, longitude
            """,
            nativeQuery = true)
    List<Object[]> findClusters(
            @Param("city") String city,
            @Param("category") String category,
            @Param("minLatitude") double minLatitude,
            @Param("minLongitude") double minLongitude,
            @Param("maxLatitude") double maxLatitude,
            @Param("maxLongitude") double maxLongitude,
            @Param("gridSizeMeters") double gridSizeMeters,
            Pageable pageable);

    /** Lock before RSVP/group rows because ownership transfer updates another user's RSVP. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select e from Event e where e.id = :id")
    Optional<Event> lockForParticipation(@Param("id") UUID id);
}
