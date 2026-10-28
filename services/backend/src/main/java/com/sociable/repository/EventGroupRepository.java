package com.sociable.repository;

import com.sociable.dto.CreateEventGroupRequest;
import com.sociable.dto.EventGroupSummary;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

/** Uses the existing datasource and tables, sharing Spring's transaction with JPA. */
@Repository
@RequiredArgsConstructor
public class EventGroupRepository {
    private final JdbcTemplate jdbc;

    public record JoinTarget(UUID id, UUID eventId, int maxMembers, String status) {}

    public Optional<UUID> findEventId(UUID groupId) {
        return jdbc.queryForList("SELECT event_id FROM public.event_groups WHERE id = ?",
                UUID.class, groupId).stream().findFirst();
    }

    public Optional<JoinTarget> lockJoinTarget(UUID groupId, UUID eventId) {
        return jdbc.query("""
                SELECT id, event_id, max_members, status FROM public.event_groups
                WHERE id = ? AND event_id = ? FOR UPDATE
                """, (row, index) -> new JoinTarget(row.getObject("id", UUID.class),
                row.getObject("event_id", UUID.class), row.getInt("max_members"), row.getString("status")),
                groupId, eventId).stream().findFirst();
    }

    public Optional<UUID> findActiveGroup(UUID eventId, UUID userId) {
        return jdbc.queryForList("""
                SELECT group_id FROM public.event_group_members
                WHERE event_id = ? AND user_id = ? AND left_at IS NULL
                """, UUID.class, eventId, userId).stream().findFirst();
    }

    public int countActiveMembers(UUID groupId) {
        return jdbc.queryForObject("""
                SELECT COUNT(*)::integer FROM public.event_group_members
                WHERE group_id = ? AND left_at IS NULL
                """, Integer.class, groupId);
    }

    public void insertMember(UUID groupId, UUID eventId, UUID userId) {
        jdbc.update("""
                INSERT INTO public.event_group_members (group_id, event_id, user_id, role)
                VALUES (?, ?, ?, 'member')
                """, groupId, eventId, userId);
    }

    public void updateMemberCount(UUID groupId, int count, String status) {
        jdbc.update("UPDATE public.event_groups SET member_count = ?, status = ? WHERE id = ?",
                count, status, groupId);
    }

    public boolean lockRsvp(UUID eventId, UUID userId) {
        return !jdbc.queryForList("""
                SELECT id FROM public.event_rsvps
                WHERE event_id = ? AND user_id = ? FOR UPDATE
                """, UUID.class, eventId, userId).isEmpty();
    }

    public boolean hasMembershipOrCreatedGroup(UUID eventId, UUID userId) {
        return Boolean.TRUE.equals(jdbc.queryForObject("""
                SELECT EXISTS (SELECT 1 FROM public.event_group_members
                    WHERE event_id = ? AND user_id = ? AND left_at IS NULL)
                OR EXISTS (SELECT 1 FROM public.event_groups
                    WHERE event_id = ? AND created_by = ? AND status IN ('open', 'full'))
                """, Boolean.class, eventId, userId, eventId, userId));
    }

    public UUID insertGroup(UUID eventId, UUID userId, CreateEventGroupRequest request) {
        return jdbc.queryForObject("""
                INSERT INTO public.event_groups (event_id, created_by, name, description, max_members)
                VALUES (?, ?, ?, ?, ?) RETURNING id
                """, UUID.class, eventId, userId, request.name(), request.description(), request.maxMembers());
    }

    public void insertOwner(UUID groupId, UUID eventId, UUID userId) {
        jdbc.update("""
                INSERT INTO public.event_group_members (group_id, event_id, user_id, role)
                VALUES (?, ?, ?, 'owner')
                """, groupId, eventId, userId);
    }

    public List<EventGroupSummary> findByEvent(UUID eventId, UUID viewerId) {
        return jdbc.query("""
                SELECT g.id, g.event_id, g.name, g.description, g.max_members,
                       g.member_count, g.status, m.role
                FROM public.event_groups g
                LEFT JOIN public.event_group_members m ON m.group_id = g.id
                    AND m.user_id = ? AND m.left_at IS NULL
                WHERE g.event_id = ? AND g.status <> 'cancelled'
                ORDER BY g.created_at DESC, g.id DESC
                """, (row, index) -> new EventGroupSummary(
                row.getObject("id", UUID.class), row.getObject("event_id", UUID.class),
                row.getString("name"), row.getString("description"), row.getInt("max_members"),
                row.getInt("member_count"), row.getString("status"),
                row.getString("role") == null ? null : new EventGroupSummary.Membership(row.getString("role"))),
                viewerId, eventId);
    }

    /** Called synchronously within RSVP cancellation; lock order is RSVP, then group. */
    public void removeMembership(UUID eventId, UUID userId) {
        var groups = jdbc.queryForList("""
                SELECT g.id FROM public.event_groups g
                JOIN public.event_group_members m ON m.group_id = g.id
                WHERE m.event_id = ? AND m.user_id = ? AND m.left_at IS NULL
                FOR UPDATE OF g
                """, UUID.class, eventId, userId);
        for (UUID groupId : groups) {
            var roles = jdbc.queryForList("""
                    UPDATE public.event_group_members SET left_at = NOW()
                    WHERE group_id = ? AND user_id = ? AND left_at IS NULL RETURNING role
                    """, String.class, groupId, userId);
            if (roles.contains("owner")) {
                jdbc.update("""
                        UPDATE public.event_group_members SET role = 'owner'
                        WHERE id = (SELECT id FROM public.event_group_members
                            WHERE group_id = ? AND left_at IS NULL
                            ORDER BY joined_at ASC, id ASC LIMIT 1)
                        """, groupId);
            }
            jdbc.update("""
                    UPDATE public.event_groups g SET member_count = counts.total,
                        status = CASE WHEN counts.total = 0 THEN 'cancelled'
                            WHEN g.status IN ('closed', 'cancelled') THEN g.status
                            WHEN counts.total >= g.max_members THEN 'full' ELSE 'open' END
                    FROM (SELECT COUNT(*)::integer AS total FROM public.event_group_members
                        WHERE group_id = ? AND left_at IS NULL) counts
                    WHERE g.id = ?
                    """, groupId, groupId);
        }
    }
}
