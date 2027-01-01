package com.sociable.repository;

import com.sociable.service.ConversationRetentionJob;
import org.junit.jupiter.api.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.springframework.jdbc.support.JdbcTransactionManager;
import org.springframework.jdbc.datasource.init.ResourceDatabasePopulator;
import org.springframework.core.io.FileSystemResource;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.*;
import java.nio.file.Path;
import java.time.OffsetDateTime;
import java.util.*;
import static org.assertj.core.api.Assertions.*;

@Testcontainers(disabledWithoutDocker = true)
class ConversationRetentionTest {
    @Container static final PostgreSQLContainer<?> DB = new PostgreSQLContainer<>("postgres:17-alpine");
    JdbcTemplate jdbc;
    ConversationRetentionJob job;
    @BeforeEach void setup() {
        jdbc = new JdbcTemplate(new DriverManagerDataSource(DB.getJdbcUrl(), DB.getUsername(), DB.getPassword()));
        if (jdbc.queryForObject("SELECT to_regclass('public.messages')::text", String.class) == null) {
            jdbc.execute("CREATE ROLE anon"); jdbc.execute("CREATE ROLE authenticated");
            jdbc.execute("CREATE TABLE profiles(id UUID PRIMARY KEY)");
            jdbc.execute("CREATE TABLE events(id UUID PRIMARY KEY, end_time TIMESTAMPTZ)");
            jdbc.execute("CREATE TABLE event_groups(id UUID PRIMARY KEY, event_id UUID REFERENCES events(id))");
            Path root = Path.of("").toAbsolutePath();
            while (root != null && !root.resolve("supabase/migrations").toFile().isDirectory()) root = root.getParent();
            for (String file : List.of("20261110000000_conversations_and_messages.sql", "20261116000000_message_sending.sql", "20261116000001_message_outbox.sql", "20261116000002_temporary_unread.sql"))
                new ResourceDatabasePopulator(new FileSystemResource(root.resolve("supabase/migrations/" + file))).execute(jdbc.getDataSource());
        }
        jdbc.execute("TRUNCATE events, event_groups, conversations, messages, profiles, messaging_unread_users CASCADE");
        job = new ConversationRetentionJob(new ConversationRepository(jdbc), new JdbcTransactionManager(jdbc.getDataSource()));
    }
    UUID conversation(OffsetDateTime end) {
        var event = UUID.randomUUID(); var group = UUID.randomUUID(); var conversation = UUID.randomUUID();
        jdbc.update("INSERT INTO events VALUES (?, ?)", event, end);
        jdbc.update("INSERT INTO event_groups VALUES (?, ?)", group, event);
        jdbc.update("INSERT INTO conversations(id, event_group_id) VALUES (?, ?)", conversation, group);
        return conversation;
    }
    boolean exists(UUID id) { return jdbc.queryForObject("SELECT EXISTS(SELECT 1 FROM conversations WHERE id = ?)", Boolean.class, id); }
    @Test void deletesWholeExpiredConversationAndCascadesDependentData() {
        var expired = conversation(OffsetDateTime.now().minusHours(25));
        var active = conversation(OffsetDateTime.now().minusHours(23));
        var unknownEnd = conversation(null);
        var user = UUID.randomUUID(); var message = UUID.randomUUID();
        jdbc.update("INSERT INTO profiles VALUES (?)", user);
        jdbc.update("INSERT INTO messages(id, conversation_id, sender_id, body) VALUES (?, ?, ?, 'hello')", message, expired, user);
        jdbc.update("INSERT INTO message_outbox(message_id) VALUES (?)", message);
        jdbc.update("INSERT INTO messaging_unread_users(user_id, expires_at) VALUES (?, NOW() + INTERVAL '1 hour')", user);
        jdbc.update("INSERT INTO messaging_unread_resets(user_id, conversation_id) VALUES (?, ?)", user, expired);
        job.cleanup();
        assertThat(exists(expired)).isFalse(); assertThat(exists(active)).isTrue(); assertThat(exists(unknownEnd)).isTrue();
        for (String table : List.of("messages", "message_outbox", "messaging_unread_resets"))
            assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM " + table, Integer.class)).isZero();
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM event_groups", Integer.class)).isEqualTo(3);
    }
    @Test void usesCurrentActualEventEndAndDeletesAtCutoff() {
        var conversation = conversation(OffsetDateTime.now().minusHours(25));
        jdbc.update("UPDATE events SET end_time = NOW() - INTERVAL '23 hours'");
        job.cleanup(); assertThat(exists(conversation)).isTrue();
        jdbc.update("UPDATE events SET end_time = NOW() - INTERVAL '24 hours'");
        job.cleanup(); assertThat(exists(conversation)).isFalse();
        job.cleanup(); // Repeated jobs/replicas are harmless.
    }
}
