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
        for (String migration : List.of("20261110000000_conversations_and_messages.sql", "20261116000000_message_sending.sql")) {
            new ResourceDatabasePopulator(new FileSystemResource(root.resolve("supabase/migrations/" + migration)))
                    .execute(Objects.requireNonNull(jdbc.getDataSource()));
        }
    }

    @BeforeEach void fixture() {
        schema();
        jdbc.execute("TRUNCATE profiles, event_groups, conversations, messages, messaging_send_buckets CASCADE");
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

    @Configuration(proxyBeanMethods = false)
    @EnableAutoConfiguration
    @Import({MessagingSecurityConfig.class, BrokerRelayHealthIndicator.class, MessageController.class,
            MessageService.class, MessageWriter.class, SendRateLimiter.class, MessageRepository.class,
            ChatAccessService.class, ConversationRepository.class})
    static class TestApp { }
}
