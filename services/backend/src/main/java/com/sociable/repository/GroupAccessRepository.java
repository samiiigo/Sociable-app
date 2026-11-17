package com.sociable.repository;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;
import java.time.OffsetDateTime;
import java.util.Optional;
import java.util.UUID;

@Repository
public class GroupAccessRepository {
    private final JdbcTemplate jdbc;
    public GroupAccessRepository(JdbcTemplate jdbc) { this.jdbc = jdbc; }

    public record Access(boolean member, String groupStatus, OffsetDateTime eventEnd) { }
    public record JoinedGroup(UUID groupId, String groupStatus, OffsetDateTime eventEnd, OffsetDateTime joinedAt) { }

    public java.util.List<JoinedGroup> joinedGroups(UUID userId) {
        return jdbc.query("""
                SELECT g.id, g.status, e.end_time, r.group_joined_at FROM public.event_rsvps r
                JOIN public.event_groups g ON g.id = r.group_id AND g.event_id = r.event_id
                JOIN public.events e ON e.id = g.event_id WHERE r.user_id = ?
                """, (row, i) -> new JoinedGroup(row.getObject("id", UUID.class), row.getString("status"),
                row.getObject("end_time", OffsetDateTime.class), row.getObject("group_joined_at", OffsetDateTime.class)), userId);
    }

    public Optional<Access> findAccess(UUID groupId, UUID userId) {
        return jdbc.query("""
                SELECT g.status, e.end_time,
                       EXISTS (SELECT 1 FROM public.event_rsvps r
                               WHERE r.group_id = g.id AND r.event_id = g.event_id AND r.user_id = ?) AS member
                FROM public.event_groups g
                JOIN public.events e ON e.id = g.event_id
                WHERE g.id = ?
                """, (row, index) -> new Access(row.getBoolean("member"), row.getString("status"),
                row.getObject("end_time", OffsetDateTime.class)), userId, groupId).stream().findFirst();
    }
}
