package com.sociable.service;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Service;
import java.util.*;

@Service
public class ChatRevocationService {
    private final JdbcTemplate jdbc;
    private final ChatAccessService access;
    public ChatRevocationService(JdbcTemplate jdbc, ChatAccessService access) { this.jdbc = jdbc; this.access = access; }

    public UUID revision(UUID user) { return revisions(List.of(user)).get(user); }

    public Map<UUID, UUID> revisions(Collection<UUID> users) {
        if (users.isEmpty()) { return Map.of(); }
        var result = new HashMap<UUID, UUID>();
        new NamedParameterJdbcTemplate(jdbc).query(
                "SELECT user_id, revision FROM public.messaging_access_revocations WHERE user_id IN (:users)",
                Map.of("users", users), row -> {
                    result.put(row.getObject("user_id", UUID.class), row.getObject("revision", UUID.class));
                });
        return result;
    }

    public void invalidate(UUID user) { access.invalidateLiveUser(user); }
}
