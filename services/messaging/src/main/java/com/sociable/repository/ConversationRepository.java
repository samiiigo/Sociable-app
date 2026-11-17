package com.sociable.repository;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;
import java.util.Optional;
import java.util.UUID;

@Repository
public class ConversationRepository {
    private final JdbcTemplate jdbc;
    public ConversationRepository(JdbcTemplate jdbc) { this.jdbc = jdbc; }
    public Optional<UUID> findGroupId(UUID conversationId) {
        return jdbc.query("SELECT event_group_id FROM public.conversations WHERE id = ?",
                (row, index) -> row.getObject("event_group_id", UUID.class), conversationId).stream().findFirst();
    }
}
