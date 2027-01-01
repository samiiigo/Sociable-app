package com.sociable.service;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;
import java.util.UUID;

/** One shared token bucket per user across conversations and service replicas. */
@Service
public class SendRateLimiter {
    private final JdbcTemplate jdbc;
    public SendRateLimiter(JdbcTemplate jdbc) { this.jdbc = jdbc; }

    // Invalid content, forbidden sends and retries also consume the request allowance.
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void acquire(UUID userId) {
        jdbc.update("INSERT INTO public.messaging_send_buckets (user_id, tokens) VALUES (?, 5) ON CONFLICT DO NOTHING", userId);
        jdbc.queryForObject("SELECT user_id FROM public.messaging_send_buckets WHERE user_id = ? FOR UPDATE", UUID.class, userId);
        // Evaluate the database clock after acquiring the lock, not at transaction start.
        int consumed = jdbc.update("""
                WITH instant AS MATERIALIZED (SELECT clock_timestamp() AS time)
                UPDATE public.messaging_send_buckets b
                SET tokens = LEAST(5.0, b.tokens + GREATEST(0, EXTRACT(EPOCH FROM (instant.time - b.refilled_at)))) - 1,
                    refilled_at = instant.time
                FROM instant
                WHERE b.user_id = ? AND LEAST(5.0, b.tokens + GREATEST(0,
                    EXTRACT(EPOCH FROM (instant.time - b.refilled_at)))) >= 1
                """, userId);
        if (consumed == 0) {
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "Message rate limit exceeded") {
                @Override public org.springframework.http.HttpHeaders getHeaders() {
                    var headers = new org.springframework.http.HttpHeaders();
                    headers.set("Retry-After", "1");
                    return headers;
                }
            };
        }
    }
}
