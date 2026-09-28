package com.sociable.repository;

import com.sociable.model.Event;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.sql.Types;
import java.util.UUID;

@Repository
public class EventIngestionRepository {
private final JdbcTemplate jdbcTemplate;

    public EventIngestionRepository(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    public UUID upsert(Event event) {
        String sql = """
            INSERT INTO public.events (
                title, description, venue, city, tags, host,
                event_date, latitude, longitude, start_time, end_time,
                category, image_url, source_link, attendee_count,
                attendees, external_source_id
            )
            VALUES (
                ?, ?, ?, ?, ?, ?,
                ?, ?, ?, ?, ?,
                ?, ?, ?, COALESCE(?, 0),
                COALESCE(CAST(? AS jsonb), '[]'::jsonb), ?
            )
            ON CONFLICT (external_source_id)
            DO UPDATE SET
                title = EXCLUDED.title,
                description = EXCLUDED.description,
                venue = EXCLUDED.venue,
                city = EXCLUDED.city,
                tags = EXCLUDED.tags,
                host = EXCLUDED.host,
                event_date = EXCLUDED.event_date,
                latitude = EXCLUDED.latitude,
                longitude = EXCLUDED.longitude,
                start_time = EXCLUDED.start_time,
                end_time = EXCLUDED.end_time,
                category = EXCLUDED.category,
                image_url = EXCLUDED.image_url,
                source_link = EXCLUDED.source_link,
                attendee_count = EXCLUDED.attendee_count,
                attendees = EXCLUDED.attendees
            RETURNING id
            """;

        return jdbcTemplate.query(connection -> {
            var statement = connection.prepareStatement(sql);

            statement.setString(1, event.getTitle());
            statement.setString(2, event.getDescription());
            statement.setString(3, event.getVenue());
            statement.setString(4, event.getCity());

            if (event.getTags() == null) {
                statement.setNull(5, Types.ARRAY);
            } else {
                statement.setArray(
                    5,
                    connection.createArrayOf("text", event.getTags())
                );
            }

            statement.setString(6, event.getHost());
            statement.setObject(7, event.getEventDate(), Types.DATE);
            statement.setObject(8, event.getLatitude(), Types.DOUBLE);
            statement.setObject(9, event.getLongitude(), Types.DOUBLE);
            statement.setObject(10, event.getStartTime());
            statement.setObject(11, event.getEndTime());
            statement.setString(12, event.getCategory());
            statement.setString(13, event.getImageUrl());
            statement.setString(14, event.getSourceLink());
            statement.setObject(15, event.getAttendeeCount(), Types.INTEGER);
            statement.setString(16, event.getAttendees());
            statement.setString(17, event.getExternalSourceId());

            return statement;
        }, result -> {
            if (!result.next()) {
                throw new IllegalStateException("Upsert returned no event ID");
            }

            return result.getObject("id", UUID.class);
        });
    }    


}
