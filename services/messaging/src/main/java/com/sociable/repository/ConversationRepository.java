package com.sociable.repository;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;
import com.sociable.dto.ConversationResponse;
import java.time.OffsetDateTime;
import java.util.Optional;
import java.util.UUID;

@Repository
public class ConversationRepository {
    private final JdbcTemplate jdbc;
    public ConversationRepository(JdbcTemplate jdbc) { this.jdbc = jdbc; }
    public ConversationResponse getOrCreate(UUID groupId) {
        // The unique event_group_id constraint arbitrates requests across all replicas.
        jdbc.update("""
                INSERT INTO public.conversations (event_group_id) VALUES (?)
                ON CONFLICT (event_group_id) DO NOTHING
                """, groupId);
        return jdbc.queryForObject("""
                SELECT id, event_group_id, created_at FROM public.conversations WHERE event_group_id = ?
                """, (row, index) -> new ConversationResponse(row.getObject("id", UUID.class),
                row.getObject("event_group_id", UUID.class), row.getObject("created_at", OffsetDateTime.class)), groupId);
    }
    public Optional<UUID> findGroupId(UUID conversationId) {
        return jdbc.query("SELECT event_group_id FROM public.conversations WHERE id = ?",
                (row, index) -> row.getObject("event_group_id", UUID.class), conversationId).stream().findFirst();
    }

    public int deleteExpiredBatch() {
        // Lock both conversation and event: parallel replicas skip this batch, and event
        // end-time edits cannot race a deletion that is already using the old cutoff.
        return jdbc.update("""
                WITH expired AS (
                    SELECT c.id FROM public.conversations c
                    JOIN public.event_groups g ON g.id = c.event_group_id
                    JOIN public.events e ON e.id = g.event_id
                    WHERE e.end_time IS NOT NULL
                      AND e.end_time <= clock_timestamp() - INTERVAL '24 hours'
                    ORDER BY c.id LIMIT 100 FOR UPDATE OF c, e SKIP LOCKED
                )
                DELETE FROM public.conversations c USING expired WHERE c.id = expired.id
                """);
    }
}
