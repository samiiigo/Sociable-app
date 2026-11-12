package com.sociable.repository;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;
import java.time.OffsetDateTime;
import java.util.Optional;
import java.util.UUID;

@Repository
public class ChatAccessRepository {
    private final JdbcTemplate jdbc;
    public ChatAccessRepository(JdbcTemplate jdbc) { this.jdbc = jdbc; }

    public record Access(boolean member, String groupStatus, OffsetDateTime eventEnd) { }

    public Optional<Access> findAccess(UUID conversationId, UUID userId) {
        return jdbc.query("""
                SELECT g.status, e.end_time,
                       EXISTS (SELECT 1 FROM public.event_rsvps r
                               WHERE r.group_id = g.id AND r.event_id = g.event_id AND r.user_id = ?) AS member
                FROM public.conversations c
                JOIN public.event_groups g ON g.id = c.event_group_id
                JOIN public.events e ON e.id = g.event_id
                WHERE c.id = ?
                """, (row, index) -> new Access(row.getBoolean("member"), row.getString("status"),
                row.getObject("end_time", OffsetDateTime.class)), userId, conversationId).stream().findFirst();
    }
}
