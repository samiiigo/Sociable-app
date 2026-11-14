package com.sociable.repository;

import org.junit.jupiter.api.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.embedded.*;
import java.time.OffsetDateTime;
import java.util.UUID;
import static org.assertj.core.api.Assertions.*;

class ChatAccessRepositoryTest {
    EmbeddedDatabase database;
    JdbcTemplate jdbc;
    ChatAccessRepository repository;
    final UUID event = UUID.randomUUID(), group = UUID.randomUUID(), conversation = UUID.randomUUID(), user = UUID.randomUUID();
    @BeforeEach void setup() {
        database = new EmbeddedDatabaseBuilder().generateUniqueName(true).setType(EmbeddedDatabaseType.H2).build();
        jdbc = new JdbcTemplate(database);
        jdbc.execute("CREATE TABLE events (id UUID PRIMARY KEY, end_time TIMESTAMP WITH TIME ZONE)");
        jdbc.execute("CREATE TABLE event_groups (id UUID PRIMARY KEY, event_id UUID, status VARCHAR)");
        jdbc.execute("CREATE TABLE conversations (id UUID PRIMARY KEY, event_group_id UUID)");
        jdbc.execute("CREATE TABLE event_rsvps (event_id UUID, group_id UUID, user_id UUID)");
        jdbc.update("INSERT INTO events VALUES (?, ?)", event, OffsetDateTime.now().plusHours(1));
        jdbc.update("INSERT INTO event_groups VALUES (?, ?, 'open')", group, event);
        jdbc.update("INSERT INTO conversations VALUES (?, ?)", conversation, group);
        repository = new ChatAccessRepository(jdbc);
    }
    @AfterEach void cleanup() { database.shutdown(); }
    @Test void resolvesConversationMembershipAndObservesLeavingTheGroup() {
        assertThat(repository.findAccess(conversation, user).orElseThrow().member()).isFalse();
        jdbc.update("INSERT INTO event_rsvps VALUES (?, ?, ?)", event, group, user);
        assertThat(repository.findAccess(conversation, user).orElseThrow().member()).isTrue();
        assertThat(repository.findAccess(conversation, UUID.randomUUID()).orElseThrow().member()).isFalse();
        jdbc.update("UPDATE event_rsvps SET group_id = NULL WHERE user_id = ?", user);
        assertThat(repository.findAccess(conversation, user).orElseThrow().member()).isFalse();
    }
    @Test void deniesUnknownConversationsAndMembershipForAnotherEvent() {
        assertThat(repository.findAccess(UUID.randomUUID(), user)).isEmpty();
        jdbc.update("INSERT INTO event_rsvps VALUES (?, ?, ?)", UUID.randomUUID(), group, user);
        assertThat(repository.findAccess(conversation, user).orElseThrow().member()).isFalse();
    }
}
