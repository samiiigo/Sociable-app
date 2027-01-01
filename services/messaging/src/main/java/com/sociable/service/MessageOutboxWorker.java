package com.sociable.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.sociable.dto.MessageResponse;
import com.sociable.realtime.BrokerMessagePublisher;
import com.sociable.repository.MessageRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.transaction.support.TransactionTemplate;
import java.util.Map;

/** Each replica claims different pending rows; no cross-replica application lock is needed. */
public class MessageOutboxWorker {
    private static final Logger log = LoggerFactory.getLogger(MessageOutboxWorker.class);
    private final JdbcTemplate jdbc;
    private final TransactionTemplate transaction;
    private final BrokerMessagePublisher publisher;
    private final ObjectMapper json;
    private record Pending(MessageResponse message, boolean deleted) { }

    public MessageOutboxWorker(JdbcTemplate jdbc, TransactionTemplate transaction,
            BrokerMessagePublisher publisher, ObjectMapper json) {
        this.jdbc = jdbc; this.transaction = transaction; this.publisher = publisher; this.json = json;
    }

    @Scheduled(fixedDelayString = "${app.messages.outbox-poll-ms:250}")
    public void publishPending() {
        for (int i = 0; i < 20; i++) {
            if (!publishOne()) { return; }
        }
    }

    private boolean publishOne() {
        try {
            return Boolean.TRUE.equals(transaction.execute(status -> {
                var pending = jdbc.query("""
                        SELECT m.* FROM public.message_outbox o JOIN public.messages m ON m.id = o.message_id
                        WHERE o.available_at <= NOW() ORDER BY o.available_at, o.message_id
                        LIMIT 1 FOR UPDATE OF o SKIP LOCKED
                        """, (row, index) -> new Pending(MessageRepository.MAPPER.mapRow(row, index),
                        row.getObject("deleted_at") != null));
                if (pending.isEmpty()) { return false; }
                var entry = pending.get(0);
                var message = entry.message();
                try {
                    if (!entry.deleted()) {
                        publisher.publish(message.conversationId(), message.id(), json.writeValueAsBytes(
                                Map.of("type", "message.created", "message", message)));
                    }
                    jdbc.update("DELETE FROM public.message_outbox WHERE message_id = ?", message.id());
                    return true;
                } catch (Exception exception) {
                    if (exception instanceof InterruptedException) { Thread.currentThread().interrupt(); }
                    jdbc.update("""
                            UPDATE public.message_outbox SET attempts = attempts + 1,
                            available_at = NOW() + LEAST(60, POWER(2, LEAST(attempts, 6))) * INTERVAL '1 second'
                            WHERE message_id = ?
                            """, message.id());
                    // Never log broker exceptions: they may contain credentials or message content.
                    log.warn("Message publication deferred; event {}", message.id());
                    return false;
                }
            }));
        } catch (RuntimeException exception) {
            log.warn("Message outbox unavailable; will retry");
            return false;
        }
    }
}
