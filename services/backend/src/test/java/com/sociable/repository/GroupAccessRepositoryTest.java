package com.sociable.repository;

import org.junit.jupiter.api.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.embedded.*;
import java.time.OffsetDateTime;
import java.util.UUID;
import static org.assertj.core.api.Assertions.*;

class GroupAccessRepositoryTest {
    EmbeddedDatabase database;
    JdbcTemplate jdbc;
    GroupAccessRepository repository;
    final UUID event = UUID.randomUUID(), group = UUID.randomUUID(), conversation = UUID.randomUUID(), user = UUID.randomUUID();
    @BeforeEach void setup() {
        database = new EmbeddedDatabaseBuilder().generateUniqueName(true).setType(EmbeddedDatabaseType.H2).build();
        jdbc = new JdbcTemplate(database);
        jdbc.execute("CREATE TABLE events (id UUID PRIMARY KEY, end_time TIMESTAMP WITH TIME ZONE)");
        jdbc.execute("CREATE TABLE event_groups (id UUID PRIMARY KEY, event_id UUID, status VARCHAR)");
        jdbc.execute("CREATE TABLE event_rsvps (event_id UUID, group_id UUID, user_id UUID)");
        jdbc.update("INSERT INTO events VALUES (?, ?)", event, OffsetDateTime.now().plusHours(1));
        jdbc.update("INSERT INTO event_groups VALUES (?, ?, 'open')", group, event);
        repository = new GroupAccessRepository(jdbc);
    }
    @AfterEach void cleanup() { database.shutdown(); }
    @Test void joinedGroupsReturnsOnlyCurrentUserMembershipWithJoinTime() {
        jdbc.execute("ALTER TABLE event_rsvps ADD group_joined_at TIMESTAMP WITH TIME ZONE");
        var joined = OffsetDateTime.now().minusHours(1).truncatedTo(java.time.temporal.ChronoUnit.MICROS);
        jdbc.update("INSERT INTO event_rsvps VALUES (?, ?, ?, ?)", event, group, user, joined);
        assertThat(repository.joinedGroups(user)).hasSize(1);
        assertThat(repository.joinedGroups(user).get(0).groupId()).isEqualTo(group);
        assertThat(repository.joinedGroups(user).get(0).joinedAt().toInstant()).isEqualTo(joined.toInstant());
        assertThat(repository.joinedGroups(UUID.randomUUID())).isEmpty();
        jdbc.update("UPDATE event_rsvps SET group_id = NULL WHERE user_id = ?", user);
        assertThat(repository.joinedGroups(user)).isEmpty();
    }
    @Test void resolvesConversationMembershipAndObservesLeavingTheGroup() {
        assertThat(repository.findAccess(group, user).orElseThrow().member()).isFalse();
        jdbc.update("INSERT INTO event_rsvps VALUES (?, ?, ?)", event, group, user);
        assertThat(repository.findAccess(group, user).orElseThrow().member()).isTrue();
        assertThat(repository.findAccess(group, UUID.randomUUID()).orElseThrow().member()).isFalse();
        jdbc.update("UPDATE event_rsvps SET group_id = NULL WHERE user_id = ?", user);
        assertThat(repository.findAccess(group, user).orElseThrow().member()).isFalse();
    }
    @Test void deniesUnknownConversationsAndMembershipForAnotherEvent() {
        assertThat(repository.findAccess(UUID.randomUUID(), user)).isEmpty();
        jdbc.update("INSERT INTO event_rsvps VALUES (?, ?, ?)", UUID.randomUUID(), group, user);
        assertThat(repository.findAccess(group, user).orElseThrow().member()).isFalse();
    }
}
