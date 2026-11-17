package com.sociable.repository;

import com.sociable.dto.MessageResponse;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Repository;
import java.time.OffsetDateTime;
import java.util.Optional;
import java.util.UUID;

@Repository
public class MessageRepository {
    public static final RowMapper<MessageResponse> MAPPER = (row, index) -> new MessageResponse(
            row.getObject("id", UUID.class), row.getObject("client_message_id", UUID.class),
            row.getObject("conversation_id", UUID.class), row.getObject("sender_id", UUID.class),
            row.getString("body"), row.getString("message_type"), row.getObject("created_at", OffsetDateTime.class));
    private final JdbcTemplate jdbc;
    public MessageRepository(JdbcTemplate jdbc) { this.jdbc = jdbc; }

    public Optional<MessageResponse> insert(UUID conversation, UUID sender, UUID clientId, String body) {
        return jdbc.query("""
                INSERT INTO public.messages (conversation_id, sender_id, idempotency_user_id, client_message_id, body)
                VALUES (?, ?, ?, ?, ?)
                ON CONFLICT (conversation_id, idempotency_user_id, client_message_id) DO NOTHING
                RETURNING *
                """, MAPPER, conversation, sender, sender, clientId, body).stream().findFirst();
    }

    public MessageResponse findRetry(UUID conversation, UUID sender, UUID clientId) {
        return jdbc.queryForObject("""
                SELECT * FROM public.messages
                WHERE conversation_id = ? AND idempotency_user_id = ? AND client_message_id = ?
                """, MAPPER, conversation, sender, clientId);
    }

}
