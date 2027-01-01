package com.sociable.repository;

import com.sociable.dto.CreateEventGroupRequest;
import com.sociable.dto.EventGroupMember;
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
                SELECT group_id FROM public.event_rsvps
                WHERE event_id = ? AND user_id = ? AND group_id IS NOT NULL
                """, UUID.class, eventId, userId).stream().findFirst();
    }

    public int countActiveMembers(UUID groupId) {
        return jdbc.queryForObject("""
                SELECT COUNT(*)::integer FROM public.event_rsvps
                WHERE group_id = ?
                """, Integer.class, groupId);
    }

    public void insertMember(UUID groupId, UUID eventId, UUID userId) {
        int updated = jdbc.update("""
                UPDATE public.event_rsvps
                SET group_id = ?, group_role = 'member', group_joined_at = NOW()
                WHERE event_id = ? AND user_id = ? AND group_id IS NULL
                """, groupId, eventId, userId);
        if (updated != 1) {
            throw new IllegalStateException("Expected to attach membership to exactly one RSVP");
        }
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
                SELECT EXISTS (SELECT 1 FROM public.event_rsvps
                    WHERE event_id = ? AND user_id = ? AND group_id IS NOT NULL)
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
        int updated = jdbc.update("""
                UPDATE public.event_rsvps
                SET group_id = ?, group_role = 'owner', group_joined_at = NOW()
                WHERE event_id = ? AND user_id = ? AND group_id IS NULL
                """, groupId, eventId, userId);
        if (updated != 1) {
            throw new IllegalStateException("Expected to attach ownership to exactly one RSVP");
        }
    }

    public List<EventGroupSummary> findByEvent(UUID eventId, UUID viewerId) {
        return jdbc.query("""
                SELECT g.id, g.event_id, g.name, g.description, g.max_members,
                       g.member_count, g.status, r.group_role AS role
                FROM public.event_groups g
                LEFT JOIN public.event_rsvps r ON r.group_id = g.id AND r.user_id = ?
                WHERE g.event_id = ? AND g.status <> 'cancelled'
                ORDER BY g.created_at DESC, g.id DESC
                """, (row, index) -> new EventGroupSummary(
                row.getObject("id", UUID.class), row.getObject("event_id", UUID.class),
                row.getString("name"), row.getString("description"), row.getInt("max_members"),
                row.getInt("member_count"), row.getString("status"),
                row.getString("role") == null ? null : new EventGroupSummary.Membership(row.getString("role"))),
                viewerId, eventId);
    }

    public List<EventGroupSummary> findMine(UUID viewerId) {
        return jdbc.query("""
                SELECT g.id, g.event_id, g.name, g.description, g.max_members,
                       g.member_count, g.status, r.group_role
                FROM public.event_groups g
                JOIN public.event_rsvps r ON r.group_id = g.id
                WHERE r.user_id = ? AND g.status <> 'cancelled'
                ORDER BY g.created_at DESC, g.id DESC
                """, (row, index) -> new EventGroupSummary(
                row.getObject("id", UUID.class), row.getObject("event_id", UUID.class),
                row.getString("name"), row.getString("description"), row.getInt("max_members"),
                row.getInt("member_count"), row.getString("status"),
                new EventGroupSummary.Membership(row.getString("group_role"))), viewerId);
    }

    public Optional<String> findRole(UUID groupId, UUID userId) {
        return jdbc.queryForList("""
                SELECT group_role FROM public.event_rsvps WHERE group_id = ? AND user_id = ?
                """, String.class, groupId, userId).stream().findFirst();
    }

    public List<EventGroupMember> findMembers(UUID groupId) {
        return jdbc.query("""
                SELECT p.id AS user_id, p.username, p.first_name, p.last_name, p.avatar_url,
                       r.group_role, r.group_joined_at
                FROM public.event_rsvps r
                JOIN public.profiles p ON p.id = r.user_id
                WHERE r.group_id = ?
                ORDER BY CASE WHEN r.group_role = 'owner' THEN 0 ELSE 1 END,
                         r.group_joined_at ASC, p.id ASC
                """, (row, index) -> new EventGroupMember(
                row.getObject("user_id", UUID.class), row.getString("username"),
                row.getString("first_name"), row.getString("last_name"),
                row.getString("avatar_url"), row.getString("group_role"),
                row.getObject("group_joined_at", java.time.OffsetDateTime.class)), groupId);
    }

    /** Caller holds the event and group locks. Preserve attendance when cancelling a group. */
    public void clearGroupMemberships(UUID groupId) {
        jdbc.update("""
                UPDATE public.event_rsvps
                SET group_id = NULL, group_role = NULL, group_joined_at = NULL
                WHERE group_id = ?
                """, groupId);
    }

    public int deleteIfEmpty(UUID groupId) {
        return jdbc.update("""
                DELETE FROM public.event_groups g WHERE g.id = ?
                AND NOT EXISTS (SELECT 1 FROM public.event_rsvps r WHERE r.group_id = g.id)
                """, groupId);
    }

    /**
     * Clears the viewer's group fields on their RSVP, transfers ownership if needed, and
     * deletes empty groups or recalculates counts. Caller must hold the event lock.
     * Must run while the RSVP row still exists (before DELETE).
     */
    public void removeMembership(UUID eventId, UUID userId) {
        lockRsvp(eventId, userId);
        var memberships = jdbc.query("""
                SELECT r.group_id, r.group_role
                FROM public.event_rsvps r
                JOIN public.event_groups g ON g.id = r.group_id
                WHERE r.event_id = ? AND r.user_id = ? AND r.group_id IS NOT NULL
                FOR UPDATE OF g, r
                """, (row, index) -> new Object[]{
                row.getObject("group_id", UUID.class), row.getString("group_role")}, eventId, userId);
        for (Object[] membership : memberships) {
            UUID groupId = (UUID) membership[0];
            String role = (String) membership[1];
            jdbc.update("""
                    UPDATE public.event_rsvps
                    SET group_id = NULL, group_role = NULL, group_joined_at = NULL
                    WHERE event_id = ? AND user_id = ? AND group_id = ?
                    """, eventId, userId, groupId);
            if ("owner".equals(role)) {
                jdbc.update("""
                        UPDATE public.event_rsvps SET group_role = 'owner'
                        WHERE id = (SELECT id FROM public.event_rsvps
                            WHERE group_id = ?
                            ORDER BY group_joined_at ASC, id ASC LIMIT 1)
                        """, groupId);
            }
            if (deleteIfEmpty(groupId) == 1) continue;
            jdbc.update("""
                    UPDATE public.event_groups g SET member_count = counts.total,
                        status = CASE WHEN g.status IN ('closed', 'cancelled') THEN g.status
                            WHEN counts.total >= g.max_members THEN 'full' ELSE 'open' END
                    FROM (SELECT COUNT(*)::integer AS total FROM public.event_rsvps
                        WHERE group_id = ?) counts
                    WHERE g.id = ?
                    """, groupId, groupId);
        }
    }
}
