package com.sociable.realtime;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.sociable.config.MessagingSecurityConfig;
import com.sociable.controller.MessageController;
import com.sociable.repository.*;
import com.sociable.service.*;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.autoconfigure.EnableAutoConfiguration;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.context.annotation.*;
import org.springframework.core.io.FileSystemResource;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.init.ResourceDatabasePopulator;
import org.springframework.test.context.*;
import org.springframework.test.web.servlet.*;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.*;
import java.nio.file.Path;
import java.time.OffsetDateTime;
import java.util.*;
import java.util.concurrent.*;
import static org.assertj.core.api.Assertions.*;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@Testcontainers(disabledWithoutDocker = true)
@SpringBootTest(classes = MessageSendingTest.TestApp.class, properties = "app.websocket.enabled=false")
@AutoConfigureMockMvc
class MessageSendingTest {
    @Container static final PostgreSQLContainer<?> POSTGRES = new PostgreSQLContainer<>("postgres:17-alpine");
    @DynamicPropertySource static void properties(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", POSTGRES::getJdbcUrl);
        registry.add("spring.datasource.username", POSTGRES::getUsername);
        registry.add("spring.datasource.password", POSTGRES::getPassword);
        registry.add("MESSAGING_TOKEN_SECRET", () -> TestTokens.SECRET);
    }
    @Autowired MockMvc mvc;
    @Autowired JdbcTemplate jdbc;
    @Autowired ObjectMapper json;
    @Autowired PlatformTransactionManager transactions;
    @Autowired UnreadService unread;
    @MockBean CoreChatAccessClient core;
    final UUID user = UUID.fromString(TestTokens.USER), group = UUID.randomUUID(), conversation = UUID.randomUUID();

    void schema() {
        if (jdbc.queryForObject("SELECT to_regclass('public.messaging_send_buckets')::text", String.class) != null) { return; }
        jdbc.execute("CREATE ROLE anon"); jdbc.execute("CREATE ROLE authenticated");
        jdbc.execute("CREATE TABLE profiles (id UUID PRIMARY KEY)");
        jdbc.execute("CREATE TABLE event_groups (id UUID PRIMARY KEY)");
        Path root = Path.of("").toAbsolutePath();
        while (root != null && !root.resolve("supabase/migrations").toFile().isDirectory()) { root = root.getParent(); }
        assertThat(root).isNotNull();
        for (String migration : List.of("20261110000000_conversations_and_messages.sql", "20261116000000_message_sending.sql", "20261116000001_message_outbox.sql", "20261116000002_temporary_unread.sql")) {
            new ResourceDatabasePopulator(new FileSystemResource(root.resolve("supabase/migrations/" + migration)))
                    .execute(Objects.requireNonNull(jdbc.getDataSource()));
        }
    }

    @BeforeEach void fixture() {
        schema();
        jdbc.execute("TRUNCATE profiles, event_groups, conversations, messages, messaging_send_buckets CASCADE");
        jdbc.execute("TRUNCATE messaging_unread_users CASCADE");
        jdbc.update("INSERT INTO profiles VALUES (?)", user);
        jdbc.update("INSERT INTO event_groups VALUES (?)", group);
        jdbc.update("INSERT INTO conversations (id, event_group_id) VALUES (?, ?)", conversation, group);
        membership(true, OffsetDateTime.now().plusHours(1));
    }
    void membership(boolean member, OffsetDateTime end) {
        when(core.findGroupAccess(group, user)).thenReturn(Optional.of(new CoreChatAccessClient.AccessResponse(member, "open", end)));
    }
    String path() { return "/api/conversations/" + conversation + "/messages"; }
    ResultActions send(UUID clientId, String body) throws Exception {
        return mvc.perform(post(path()).header("Authorization", "Bearer " + TestTokens.token(TestTokens.USER))
                .contentType("application/json").content(json.writeValueAsString(Map.of("clientMessageId", clientId, "body", body))
                        .getBytes(java.nio.charset.StandardCharsets.UTF_8)));
    }
    int count(String table) { return jdbc.queryForObject("SELECT COUNT(*) FROM public." + table, Integer.class); }

    @Test void savesServerIdentityWithStableResponse() throws Exception {
        var id = UUID.randomUUID();
        send(id, "Hello group").andExpect(status().isCreated()).andExpect(header().string("Cache-Control", "no-store"))
                .andExpect(jsonPath("$.clientMessageId").value(id.toString()))
                .andExpect(jsonPath("$.senderId").value(user.toString()))
                .andExpect(jsonPath("$.conversationId").value(conversation.toString()))
                .andExpect(jsonPath("$.messageType").value("text"))
                .andExpect(jsonPath("$.body").value("Hello group"))
                .andExpect(jsonPath("$.id").isString()).andExpect(jsonPath("$.createdAt").isString());
        assertThat(count("messages")).isEqualTo(1);
    }

    @Test void retryReturnsOriginalAndConflictingBodyIsRejected() throws Exception {
        var id = UUID.randomUUID();
        String first = send(id, "Hello").andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        String second = send(id, "Hello").andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        assertThat(json.readTree(second)).isEqualTo(json.readTree(first));
        send(id, "Different").andExpect(status().isConflict());
        assertThat(count("messages")).isEqualTo(1);
    }

    @Test void concurrentDuplicateRequestsSaveOnlyOnce() throws Exception {
        var id = UUID.randomUUID();
        try (var workers = Executors.newFixedThreadPool(2)) {
            var start = new CountDownLatch(1);
            Callable<Integer> request = () -> { start.await(); return send(id, "Hello").andReturn().getResponse().getStatus(); };
            var a = workers.submit(request); var b = workers.submit(request); start.countDown();
            assertThat(List.of(a.get(10, TimeUnit.SECONDS), b.get(10, TimeUnit.SECONDS)))
                    .containsExactlyInAnyOrder(200, 201);
        }
        assertThat(count("messages")).isEqualTo(1);
    }

    @Test void blankAndOversizedTextNeverPersists() throws Exception {
        for (String body : List.of("", " \t\n", "\u00a0\u2003", "a".repeat(2001))) {
            send(UUID.randomUUID(), body).andExpect(status().isBadRequest());
        }
        assertThat(count("messages")).isZero();
        verifyNoInteractions(core);
    }

    @Test void unicodeLimitCountsCharactersInsteadOfSurrogatePairs() throws Exception {
        send(UUID.randomUUID(), "😀".repeat(2000)).andExpect(status().isCreated());
        send(UUID.randomUUID(), "😀".repeat(2001)).andExpect(status().isBadRequest());
        assertThat(count("messages")).isEqualTo(1);
    }

    @Test void membershipExpiryUnknownConversationAndCoreFailureDenyWrites() throws Exception {
        membership(false, OffsetDateTime.now().plusHours(1));
        send(UUID.randomUUID(), "hello").andExpect(status().isForbidden());
        membership(true, OffsetDateTime.now().minusHours(25));
        send(UUID.randomUUID(), "hello").andExpect(status().isForbidden());
        when(core.findGroupAccess(group, user)).thenReturn(Optional.empty());
        send(UUID.randomUUID(), "hello").andExpect(status().isForbidden());
        jdbc.update("DELETE FROM conversations WHERE id = ?", conversation);
        send(UUID.randomUUID(), "hello").andExpect(status().isForbidden());
        assertThat(count("messages")).isZero();
    }

    @Test void authenticationMalformedJsonAndBodySizeAreEnforced() throws Exception {
        mvc.perform(post(path()).contentType("application/json").content("{}" )).andExpect(status().isUnauthorized());
        mvc.perform(post(path()).header("Authorization", "Bearer invalid")).andExpect(status().isUnauthorized());
        mvc.perform(post(path()).header("Authorization", "Bearer " + TestTokens.token(TestTokens.USER))
                .contentType("application/json").content("{")).andExpect(status().isBadRequest());
        mvc.perform(post(path()).header("Authorization", "Bearer " + TestTokens.token(TestTokens.USER))
                .contentType("application/json").content(" ".repeat(16385))).andExpect(status().isPayloadTooLarge());
        assertThat(count("messages")).isZero();
    }

    @Test void expiredTokenCannotSaveOrConsumeRateAllowance() throws Exception {
        mvc.perform(post(path()).header("Authorization", "Bearer " + TestTokens.token(TestTokens.USER,
                        java.time.Instant.now().minusSeconds(1)))
                .contentType("application/json").content(json.writeValueAsString(Map.of(
                        "clientMessageId", UUID.randomUUID(), "body", "hello"))))
                .andExpect(status().isUnauthorized());
        assertThat(count("messages")).isZero();
        assertThat(count("messaging_send_buckets")).isZero();
        verifyNoInteractions(core);
    }

    @Test void senderAndMessageTypeCannotBeForgedAndNewIdsAllowRepeatedText() throws Exception {
        mvc.perform(post(path()).header("Authorization", "Bearer " + TestTokens.token(TestTokens.USER))
                .contentType("application/json").content(json.writeValueAsString(Map.of(
                        "clientMessageId", UUID.randomUUID(), "body", "hello",
                        "senderId", TestTokens.OTHER_USER, "messageType", "system"))))
                .andExpect(status().isCreated()).andExpect(jsonPath("$.senderId").value(user.toString()))
                .andExpect(jsonPath("$.messageType").value("text"));
        send(UUID.randomUUID(), "hello").andExpect(status().isCreated());
        assertThat(count("messages")).isEqualTo(2);
    }

    @Test void sharedBucketRejectsAndRefillsAndCannotBeBypassedWithAnotherConversation() throws Exception {
        jdbc.update("INSERT INTO messaging_send_buckets VALUES (?, 0, clock_timestamp() + INTERVAL '1 hour')", user);
        send(UUID.randomUUID(), "hello").andExpect(status().isTooManyRequests()).andExpect(header().string("Retry-After", "1"));
        jdbc.update("UPDATE messaging_send_buckets SET refilled_at = clock_timestamp() - INTERVAL '1 second' WHERE user_id = ?", user);
        send(UUID.randomUUID(), "hello").andExpect(status().isCreated());
        // A separate limiter instance/transaction uses the same database allowance.
        jdbc.update("UPDATE messaging_send_buckets SET tokens = 0, refilled_at = clock_timestamp() + INTERVAL '1 hour' WHERE user_id = ?", user);
        var anotherReplica = new SendRateLimiter(new JdbcTemplate(jdbc.getDataSource()));
        assertThatThrownBy(() -> new TransactionTemplate(transactions).executeWithoutResult(s -> anotherReplica.acquire(user)))
                .isInstanceOf(org.springframework.web.server.ResponseStatusException.class);
        assertThat(count("messages")).isEqualTo(1);
    }

    @Test void anotherConversationCannotBypassSameUserRateLimit() throws Exception {
        var anotherGroup = UUID.randomUUID(); var anotherConversation = UUID.randomUUID();
        jdbc.update("INSERT INTO event_groups VALUES (?)", anotherGroup);
        jdbc.update("INSERT INTO conversations (id, event_group_id) VALUES (?, ?)", anotherConversation, anotherGroup);
        jdbc.update("INSERT INTO messaging_send_buckets VALUES (?, 0, clock_timestamp() + INTERVAL '1 hour')", user);
        mvc.perform(post("/api/conversations/" + anotherConversation + "/messages")
                .header("Authorization", "Bearer " + TestTokens.token(TestTokens.USER))
                .contentType("application/json").content(json.writeValueAsString(Map.of(
                        "clientMessageId", UUID.randomUUID(), "body", "hello"))))
                .andExpect(status().isTooManyRequests()).andExpect(header().string("Retry-After", "1"));
        assertThat(count("messages")).isZero();
        verifyNoInteractions(core);
    }

    void seedHistory(int count, boolean sameTimestamp) {
        var time = OffsetDateTime.parse("2026-11-16T12:00:00.123456Z");
        for (int i = 1; i <= count; i++) {
            jdbc.update("INSERT INTO messages (id, conversation_id, sender_id, body, created_at) VALUES (?, ?, ?, ?, ?)",
                    new UUID(0, i), conversation, user, "message-" + i, sameTimestamp ? time : time.plusSeconds(i));
        }
    }

    com.fasterxml.jackson.databind.JsonNode history(String before) throws Exception {
        var request = get(path()).header("Authorization", "Bearer " + TestTokens.token(TestTokens.USER));
        if (before != null) { request.param("before", before); }
        return json.readTree(mvc.perform(request).andExpect(status().isOk())
                .andExpect(header().string("Cache-Control", "no-store"))
                .andReturn().getResponse().getContentAsString());
    }

    @Test void historyLoadsNewestThirtyThenOlderPagesWithoutDuplicatesDespiteNewMessages() throws Exception {
        seedHistory(65, false);
        var first = history(null);
        assertThat(first.get("messages").size()).isEqualTo(30);
        assertThat(first.get("messages").get(0).get("body").asText()).isEqualTo("message-36");
        assertThat(first.get("messages").get(29).get("body").asText()).isEqualTo("message-65");
        assertThat(first.get("hasMore").asBoolean()).isTrue();
        jdbc.update("INSERT INTO messages (conversation_id, sender_id, body, created_at) VALUES (?, ?, 'new-arrival', NOW())",
                conversation, user);
        var second = history(first.get("nextCursor").asText());
        assertThat(second.get("messages").size()).isEqualTo(30);
        assertThat(second.get("messages").get(0).get("body").asText()).isEqualTo("message-6");
        assertThat(second.get("messages").get(29).get("body").asText()).isEqualTo("message-35");
        var third = history(second.get("nextCursor").asText());
        assertThat(third.get("messages").size()).isEqualTo(5);
        assertThat(third.get("hasMore").asBoolean()).isFalse();
        assertThat(third.get("nextCursor").isNull()).isTrue();
        var ids = new HashSet<String>();
        for (var page : List.of(first, second, third)) {
            for (var message : page.get("messages")) { assertThat(ids.add(message.get("id").asText())).isTrue(); }
        }
        assertThat(ids).hasSize(65);
        assertThat(count("messaging_send_buckets")).isZero();
    }

    @Test void historyUsesIdTiebreakerAndPreservesTimestampPrecision() throws Exception {
        seedHistory(31, true);
        var first = history(null);
        assertThat(first.get("messages").get(0).get("body").asText()).isEqualTo("message-2");
        var second = history(first.get("nextCursor").asText());
        assertThat(second.get("messages").size()).isEqualTo(1);
        assertThat(second.get("messages").get(0).get("body").asText()).isEqualTo("message-1");
        assertThat(second.get("hasMore").asBoolean()).isFalse();
    }

    @Test void historyHandlesEmptyChatAndExactlyThirtyMessages() throws Exception {
        var empty = history(null);
        assertThat(empty.get("messages").size()).isZero();
        assertThat(empty.get("hasMore").asBoolean()).isFalse();
        assertThat(empty.get("nextCursor").isNull()).isTrue();
        seedHistory(30, false);
        var page = history(null);
        assertThat(page.get("messages").size()).isEqualTo(30);
        assertThat(page.get("hasMore").asBoolean()).isFalse();
        assertThat(page.get("nextCursor").isNull()).isTrue();
    }

    @Test void historyRequiresAuthenticationMembershipAndUnexpiredChatOnEveryPage() throws Exception {
        seedHistory(31, false);
        String cursor = history(null).get("nextCursor").asText();
        mvc.perform(get(path())).andExpect(status().isUnauthorized());
        mvc.perform(get(path()).header("Authorization", "Bearer invalid")).andExpect(status().isUnauthorized());
        membership(false, OffsetDateTime.now().plusHours(1));
        mvc.perform(get(path()).param("before", cursor).header("Authorization", "Bearer " + TestTokens.token(TestTokens.USER)))
                .andExpect(status().isForbidden());
        membership(true, OffsetDateTime.now().minusHours(25));
        mvc.perform(get(path()).header("Authorization", "Bearer " + TestTokens.token(TestTokens.USER)))
                .andExpect(status().isForbidden());
        when(core.findGroupAccess(group, user)).thenReturn(Optional.empty());
        mvc.perform(get(path()).header("Authorization", "Bearer " + TestTokens.token(TestTokens.USER)))
                .andExpect(status().isForbidden());
    }

    @Test void newlyJoinedMemberCanReadMessagesSentBeforeJoining() throws Exception {
        seedHistory(5, false);
        var other = UUID.fromString(TestTokens.OTHER_USER);
        when(core.findGroupAccess(group, other)).thenReturn(Optional.of(
                new CoreChatAccessClient.AccessResponse(true, "open", OffsetDateTime.now().plusHours(1))));
        mvc.perform(get(path()).header("Authorization", "Bearer " + TestTokens.token(TestTokens.OTHER_USER)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.messages.length()").value(5))
                .andExpect(jsonPath("$.messages[0].body").value("message-1"));
    }

    @Test void historyRejectsBadLimitsAndCursorsIncludingAnotherConversationCursor() throws Exception {
        for (String limit : List.of("0", "101", "-1", "abc")) {
            mvc.perform(get(path()).param("limit", limit).header("Authorization", "Bearer " + TestTokens.token(TestTokens.USER)))
                    .andExpect(status().isBadRequest());
        }
        for (String cursor : List.of("", "not-a-cursor", "x".repeat(257))) {
            mvc.perform(get(path()).param("before", cursor).header("Authorization", "Bearer " + TestTokens.token(TestTokens.USER)))
                    .andExpect(status().isBadRequest());
        }
        seedHistory(31, false);
        String cursor = history(null).get("nextCursor").asText();
        mvc.perform(get("/api/conversations/" + UUID.randomUUID() + "/messages").param("before", cursor)
                .header("Authorization", "Bearer " + TestTokens.token(TestTokens.USER))).andExpect(status().isBadRequest());
    }

    @Test void historySupportsCustomPageSizeAndExcludesSoftDeletedMessages() throws Exception {
        seedHistory(3, false);
        jdbc.update("UPDATE messages SET deleted_at = NOW() WHERE id = ?", new UUID(0, 3));
        mvc.perform(get(path()).param("limit", "1").header("Authorization", "Bearer " + TestTokens.token(TestTokens.USER)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.messages.length()").value(1))
                .andExpect(jsonPath("$.messages[0].body").value("message-2"))
                .andExpect(jsonPath("$.hasMore").value(true));
    }


    void unreadGroups() {
        when(core.joinedGroups(user)).thenReturn(Optional.of(List.of(new CoreChatAccessClient.JoinedGroup(
                group, "open", OffsetDateTime.now().plusHours(1), OffsetDateTime.now().minusHours(1)))));
    }
    void incoming() {
        var other = UUID.fromString(TestTokens.OTHER_USER);
        jdbc.update("INSERT INTO profiles VALUES (?) ON CONFLICT DO NOTHING", other);
        jdbc.update("INSERT INTO messages (conversation_id, sender_id, body, created_at) VALUES (?, ?, 'incoming', clock_timestamp())", conversation, other);
    }
    void unreadCount(int expected) throws Exception {
        mvc.perform(get("/api/groups/unread-counts").header("Authorization", "Bearer " + TestTokens.token(TestTokens.USER)))
                .andExpect(status().isOk()).andExpect(jsonPath("$[0].groupId").value(group.toString()))
                .andExpect(jsonPath("$[0].unreadCount").value(expected));
    }
    @Test void temporaryUnreadCountsOnlyOtherMessagesWhileConnectedAndSharesTabs() throws Exception {
        unreadGroups(); incoming(); unreadCount(0);
        unread.connect("tab-one", user, java.time.Instant.now().plusSeconds(300));
        incoming(); unreadCount(1);
        send(UUID.randomUUID(), "own message").andExpect(status().isCreated()); unreadCount(1);
        unread.connect("tab-two", user, java.time.Instant.now().plusSeconds(300)); unreadCount(1);
        unread.disconnect("tab-one", user); incoming(); unreadCount(2);
        unread.disconnect("tab-two", user); unreadCount(0);
        unread.connect("new-session", user, java.time.Instant.now().plusSeconds(300)); unreadCount(0);
    }
    @Test void openingConversationAndExplicitResetAllClearUnread() throws Exception {
        unreadGroups(); unread.connect("tab", user, java.time.Instant.now().plusSeconds(300));
        incoming(); unreadCount(1);
        mvc.perform(post("/api/groups/" + group + "/conversation").header("Authorization", "Bearer " + TestTokens.token(TestTokens.USER)))
                .andExpect(status().isOk()); unreadCount(0);
        incoming(); unreadCount(1);
        mvc.perform(post("/api/groups/unread-counts/reset").header("Authorization", "Bearer " + TestTokens.token(TestTokens.USER)))
                .andExpect(status().isNoContent()); unreadCount(0);
        incoming();
        mvc.perform(post("/api/conversations/" + conversation + "/unread/reset").header("Authorization", "Bearer " + TestTokens.token(TestTokens.USER)))
                .andExpect(status().isNoContent()); unreadCount(0);
    }
    @Test void unreadRequiresAuthenticationAndCurrentMembershipAndExpiresAfterCrash() throws Exception {
        mvc.perform(get("/api/groups/unread-counts")).andExpect(status().isUnauthorized());
        unreadGroups(); unread.connect("crashed", user, java.time.Instant.now().plusSeconds(300)); incoming(); unreadCount(1);
        jdbc.update("UPDATE messaging_unread_users SET expires_at = NOW() - INTERVAL '1 second'");
        unread.cleanup(); unreadCount(0);
        assertThat(count("messaging_unread_resets")).isZero();
        membership(false, OffsetDateTime.now().plusHours(1));
        mvc.perform(post("/api/conversations/" + conversation + "/unread/reset").header("Authorization", "Bearer " + TestTokens.token(TestTokens.USER)))
                .andExpect(status().isForbidden());
        when(core.joinedGroups(user)).thenReturn(Optional.of(List.of()));
        mvc.perform(get("/api/groups/unread-counts").header("Authorization", "Bearer " + TestTokens.token(TestTokens.USER)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(0));
    }

    @Configuration(proxyBeanMethods = false)
    @EnableAutoConfiguration
    @Import({MessagingSecurityConfig.class, BrokerRelayHealthIndicator.class, MessageController.class,
            MessageService.class, MessageWriter.class, SendRateLimiter.class, MessageRepository.class,
            ChatAccessService.class, ConversationRepository.class, UnreadService.class,
            com.sociable.controller.UnreadController.class, ConversationService.class,
            com.sociable.controller.ConversationController.class})
    static class TestApp { }
}
