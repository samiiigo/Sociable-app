package com.sociable.service;

import org.springframework.stereotype.Service;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import java.time.*;
import java.util.*;

/** Temporary, shared per-user state. Counts are derived from unique saved messages. */
@Service
public class UnreadService {
    public record Count(UUID groupId, UUID conversationId, long unreadCount) { }
    private final JdbcTemplate jdbc;
    private final CoreChatAccessClient core;
    private final ChatAccessService access;
    public UnreadService(JdbcTemplate jdbc, CoreChatAccessClient core, ChatAccessService access) {
        this.jdbc = jdbc; this.core = core; this.access = access;
    }

    @Transactional
    public void connect(String session, UUID user, Instant tokenExpiry) {
        jdbc.update("INSERT INTO messaging_unread_users(user_id, expires_at) VALUES (?, NOW()) ON CONFLICT DO NOTHING", user);
        jdbc.queryForObject("SELECT user_id FROM messaging_unread_users WHERE user_id = ? FOR UPDATE", UUID.class, user);
        boolean active = Boolean.TRUE.equals(jdbc.queryForObject("SELECT EXISTS(SELECT 1 FROM messaging_unread_connections WHERE user_id = ? AND expires_at > clock_timestamp())", Boolean.class, user));
        if (!active) {
            jdbc.update("DELETE FROM messaging_unread_resets WHERE user_id = ?", user);
            jdbc.update("UPDATE messaging_unread_users SET connected_since = clock_timestamp() WHERE user_id = ?", user);
        }
        var expiry = tokenExpiry.atOffset(ZoneOffset.UTC);
        jdbc.update("""
                INSERT INTO messaging_unread_connections VALUES (?, ?, LEAST(?, clock_timestamp() + INTERVAL '45 seconds'))
                ON CONFLICT (session_id) DO UPDATE SET expires_at = EXCLUDED.expires_at
                """, session, user, expiry);
        jdbc.update("UPDATE messaging_unread_users SET expires_at = (SELECT MAX(expires_at) FROM messaging_unread_connections WHERE user_id = ?) WHERE user_id = ?", user, user);
    }

    public record Lease(String session, UUID user, Instant tokenExpiry) { }
    @Transactional
    public void renew(List<Lease> leases) {
        if (leases.isEmpty()) { return; }
        var named = new NamedParameterJdbcTemplate(jdbc);
        var parameters = Map.of("users", leases.stream().map(Lease::user).distinct().toList());
        named.query("SELECT user_id FROM messaging_unread_users WHERE user_id IN (:users) ORDER BY user_id FOR UPDATE",
                parameters, (row, i) -> row.getObject(1));
        jdbc.batchUpdate("UPDATE messaging_unread_connections SET expires_at = LEAST(?, clock_timestamp() + INTERVAL '45 seconds') WHERE session_id = ? AND user_id = ? AND expires_at > clock_timestamp()",
                leases.stream().map(l -> new Object[] {l.tokenExpiry().atOffset(ZoneOffset.UTC), l.session(), l.user()}).toList());
        named.update("UPDATE messaging_unread_users u SET expires_at = (SELECT COALESCE(MAX(expires_at), NOW()) FROM messaging_unread_connections s WHERE s.user_id = u.user_id) WHERE u.user_id IN (:users)", parameters);
    }

    @Transactional
    public void disconnect(String session, UUID user) {
        jdbc.query("SELECT user_id FROM messaging_unread_users WHERE user_id = ? FOR UPDATE", (row, i) -> row.getObject(1), user);
        jdbc.update("DELETE FROM messaging_unread_connections WHERE session_id = ? AND user_id = ?", session, user);
        jdbc.update("UPDATE messaging_unread_users SET expires_at = (SELECT COALESCE(MAX(expires_at), NOW()) FROM messaging_unread_connections WHERE user_id = ?) WHERE user_id = ?", user, user);
        jdbc.update("DELETE FROM messaging_unread_users WHERE user_id = ? AND expires_at <= clock_timestamp()", user);
    }

    @Scheduled(fixedDelay = 30000)
    public void cleanup() {
        // A concurrent renew updates expires_at, so row-lock rechecks preserve live users.
        jdbc.update("WITH expired AS (SELECT user_id FROM messaging_unread_users WHERE expires_at <= clock_timestamp() LIMIT 100 FOR UPDATE SKIP LOCKED) DELETE FROM messaging_unread_users u USING expired e WHERE u.user_id = e.user_id");
        jdbc.update("DELETE FROM messaging_unread_connections WHERE expires_at <= clock_timestamp()");
    }

    private List<CoreChatAccessClient.JoinedGroup> groups(UUID user) {
        return core.joinedGroups(user).orElseThrow(() -> new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,
                "Group membership unavailable")).stream().filter(g -> g.groupId() != null && g.groupStatus() != null
                && Set.of("open", "full", "closed").contains(g.groupStatus()) && g.eventEnd() != null
                && Instant.now().isBefore(g.eventEnd().toInstant().plusSeconds(86400))).toList();
    }

    public List<Count> counts(UUID user) {
        var groups = groups(user);
        if (groups.isEmpty()) { return List.of(); }
        var parameters = new org.springframework.jdbc.core.namedparam.MapSqlParameterSource("user", user);
        var values = new ArrayList<String>();
        for (int i = 0; i < groups.size(); i++) {
            values.add("(CAST(:g" + i + " AS uuid), CAST(:j" + i + " AS timestamptz))");
            parameters.addValue("g" + i, groups.get(i).groupId()).addValue("j" + i, groups.get(i).joinedAt());
        }
        var found = new NamedParameterJdbcTemplate(jdbc).query("""
                SELECT c.event_group_id, c.id,
                  (SELECT COUNT(*) FROM messages m JOIN messaging_unread_users u ON u.user_id = :user
                   LEFT JOIN messaging_unread_resets r ON r.user_id = u.user_id AND r.conversation_id = c.id
                   WHERE m.conversation_id = c.id AND m.deleted_at IS NULL AND m.message_type = 'text' AND u.expires_at > clock_timestamp()
                     AND m.created_at > GREATEST(u.connected_since, COALESCE(r.reset_at, u.connected_since), membership.joined_at)
                     AND COALESCE(m.idempotency_user_id, m.sender_id) IS DISTINCT FROM :user) AS unread
                FROM conversations c JOIN (VALUES %s) AS membership(group_id, joined_at) ON membership.group_id = c.event_group_id
                """.formatted(String.join(",", values)), parameters,
                (row, i) -> new Count(row.getObject(1, UUID.class), row.getObject(2, UUID.class), row.getLong(3)));
        var byGroup = new HashMap<UUID, Count>();
        found.forEach(c -> byGroup.put(c.groupId(), c));
        return groups.stream().map(g -> byGroup.getOrDefault(g.groupId(), new Count(g.groupId(), null, 0))).toList();
    }

    @Transactional
    public void reset(UUID user, UUID conversation) {
        access.requireAccess(conversation, user);
        resetOpened(user, conversation);
    }

    /** Caller has already authorized opening this conversation. */
    @Transactional
    public void resetOpened(UUID user, UUID conversation) {
        jdbc.query("SELECT user_id FROM messaging_unread_users WHERE user_id = ? FOR UPDATE", (row, i) -> row.getObject(1), user);
        jdbc.update("""
                INSERT INTO messaging_unread_resets(user_id, conversation_id, reset_at)
                SELECT user_id, ?, clock_timestamp() FROM messaging_unread_users
                WHERE user_id = ? AND expires_at > clock_timestamp()
                ON CONFLICT(user_id, conversation_id) DO UPDATE SET reset_at = EXCLUDED.reset_at
                """, conversation, user);
    }

    @Transactional
    public void resetAll(UUID user) {
        var groups = groups(user);
        if (groups.isEmpty()) { return; }
        jdbc.query("SELECT user_id FROM messaging_unread_users WHERE user_id = ? FOR UPDATE", (row, i) -> row.getObject(1), user);
        new NamedParameterJdbcTemplate(jdbc).update("""
                INSERT INTO messaging_unread_resets(user_id, conversation_id, reset_at)
                SELECT u.user_id, c.id, clock_timestamp() FROM messaging_unread_users u CROSS JOIN conversations c
                WHERE u.user_id = :user AND u.expires_at > clock_timestamp() AND c.event_group_id IN (:groups)
                ON CONFLICT(user_id, conversation_id) DO UPDATE SET reset_at = EXCLUDED.reset_at
                """, Map.of("user", user, "groups", groups.stream().map(CoreChatAccessClient.JoinedGroup::groupId).toList()));
    }
}
