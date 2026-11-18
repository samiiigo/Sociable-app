package com.sociable.realtime;

import com.sociable.service.*;
import org.junit.jupiter.api.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.springframework.jdbc.support.JdbcTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.socket.*;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.*;
import java.nio.file.Path;
import java.time.Instant;
import java.util.*;
import java.util.concurrent.TimeUnit;
import static org.assertj.core.api.Assertions.*;
import static org.awaitility.Awaitility.await;
import static org.mockito.Mockito.*;

@Testcontainers(disabledWithoutDocker=true)
class ChatRevocationRuntimeTest {
    @Container static final PostgreSQLContainer<?> DB = new PostgreSQLContainer<>("postgres:17-alpine");
    JdbcTemplate jdbc;
    ChatAccessService access;
    ChatRevocationService revocations;
    final UUID user = UUID.randomUUID(), group = UUID.randomUUID();
    @BeforeEach void setup() throws Exception {
        jdbc = new JdbcTemplate(new DriverManagerDataSource(DB.getJdbcUrl(), DB.getUsername(), DB.getPassword()));
        if (jdbc.queryForObject("SELECT to_regclass('public.messaging_access_revocations')::text", String.class) == null) {
            jdbc.execute("CREATE ROLE anon"); jdbc.execute("CREATE ROLE authenticated");
            jdbc.execute("CREATE TABLE event_rsvps(user_id UUID PRIMARY KEY, group_id UUID)");
            Path root = Path.of("").toAbsolutePath();
            while (root != null && !root.resolve("supabase/migrations").toFile().isDirectory()) root = root.getParent();
            // Let PostgreSQL parse the dollar-quoted trigger body, not Spring's semicolon splitter.
            jdbc.execute(java.nio.file.Files.readString(root.resolve("supabase/migrations/20261116000003_chat_access_revocation.sql")));
        }
        jdbc.execute("TRUNCATE event_rsvps, messaging_access_revocations");
        jdbc.update("INSERT INTO event_rsvps VALUES (?, ?)", user, group);
        access = mock(ChatAccessService.class);
        revocations = new ChatRevocationService(jdbc, access);
    }
    WebSocketSession connect(AuthenticatedSocketRegistry registry, String id) throws Exception {
        var socket = mock(WebSocketSession.class);
        when(socket.getId()).thenReturn(id); when(socket.isOpen()).thenReturn(true);
        registry.decorate(mock(WebSocketHandler.class)).afterConnectionEstablished(socket);
        registry.authenticate(id, Instant.now().plusSeconds(300), user.toString());
        return socket;
    }
    @Test void leaveAutomaticallyRevokesIdleSocketsOnBothReplicas() throws Exception {
        try (var a = new AuthenticatedSocketRegistry(null, revocations); var b = new AuthenticatedSocketRegistry(null, revocations)) {
            var first = connect(a, "replica-a"); var second = connect(b, "replica-b");
            jdbc.update("UPDATE event_rsvps SET group_id = NULL WHERE user_id = ?", user);
            await().atMost(6, TimeUnit.SECONDS).untilAsserted(() -> {
                verify(first).close(CloseStatus.POLICY_VIOLATION); verify(second).close(CloseStatus.POLICY_VIOLATION);
            });
            assertThat(a.isAuthenticated("replica-a")).isFalse();
            assertThat(b.isAuthenticated("replica-b")).isFalse();
            verify(access, atLeast(2)).invalidateLiveUser(user);
        }
    }
    @Test void rollbackDoesNotRevokeAndRsvpDeleteDoes() {
        var transaction = new TransactionTemplate(new JdbcTransactionManager(jdbc.getDataSource()));
        transaction.executeWithoutResult(status -> {
            jdbc.update("UPDATE event_rsvps SET group_id = NULL WHERE user_id = ?", user);
            status.setRollbackOnly();
        });
        assertThat(revocations.revision(user)).isNull();
        jdbc.update("DELETE FROM event_rsvps WHERE user_id = ?", user);
        assertThat(revocations.revision(user)).isNotNull();
    }
    @Test void previousMarkerDoesNotRevokeNewSocketButNewRemovalDoes() throws Exception {
        jdbc.update("UPDATE event_rsvps SET group_id = NULL WHERE user_id = ?", user);
        try (var registry = new AuthenticatedSocketRegistry(null, revocations)) {
            var socket = connect(registry, "new-connection");
            registry.checkRevocations(); verify(socket, never()).close(any());
            jdbc.update("UPDATE event_rsvps SET group_id = ? WHERE user_id = ?", group, user);
            jdbc.update("DELETE FROM event_rsvps WHERE user_id = ?", user);
            registry.checkRevocations(); verify(socket).close(CloseStatus.POLICY_VIOLATION);
        }
    }
    @Test void databaseOutageFailsClosed() throws Exception {
        var failing = mock(ChatRevocationService.class);
        when(failing.revisions(anyCollection())).thenThrow(new IllegalStateException("offline"));
        try (var registry = new AuthenticatedSocketRegistry(null, failing)) {
            var socket = connect(registry, "outage");
            registry.checkRevocations(); verify(socket).close(CloseStatus.POLICY_VIOLATION);
        }
    }
}
