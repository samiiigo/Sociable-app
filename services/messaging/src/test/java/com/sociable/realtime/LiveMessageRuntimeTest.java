package com.sociable.realtime;

import com.sociable.config.*;
import com.sociable.controller.MessageController;
import com.sociable.repository.*;
import com.sociable.service.*;
import org.junit.jupiter.api.Test;
import org.springframework.boot.autoconfigure.EnableAutoConfiguration;
import org.springframework.boot.builder.SpringApplicationBuilder;
import org.springframework.boot.web.servlet.context.ServletWebServerApplicationContext;
import org.springframework.context.annotation.*;
import org.springframework.core.io.FileSystemResource;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.springframework.jdbc.datasource.init.ResourceDatabasePopulator;
import org.springframework.messaging.simp.stomp.StompBrokerRelayMessageHandler;
import org.springframework.web.socket.*;
import org.springframework.web.socket.client.standard.StandardWebSocketClient;
import org.springframework.web.socket.handler.TextWebSocketHandler;
import org.testcontainers.containers.GenericContainer;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.containers.wait.strategy.Wait;
import org.testcontainers.images.builder.Transferable;
import org.testcontainers.junit.jupiter.*;
import java.net.URI;
import java.net.http.*;
import java.nio.file.Path;
import java.time.OffsetDateTime;
import java.util.*;
import java.util.concurrent.*;
import static org.assertj.core.api.Assertions.*;
import static org.awaitility.Awaitility.await;
import static org.mockito.Mockito.*;
import static java.util.concurrent.TimeUnit.SECONDS;

@Testcontainers(disabledWithoutDocker = true)
class LiveMessageRuntimeTest {
    @Container static final PostgreSQLContainer<?> DB = new PostgreSQLContainer<>("postgres:17-alpine");
    @Container static final GenericContainer<?> BROKER = new GenericContainer<>("rabbitmq:4.2-management")
            .withEnv("RABBITMQ_DEFAULT_USER", "integration").withEnv("RABBITMQ_DEFAULT_PASS", "integration-only")
            .withCopyToContainer(Transferable.of("[rabbitmq_management,rabbitmq_stomp].\n"), "/etc/rabbitmq/enabled_plugins")
            .withExposedPorts(61613).waitingFor(Wait.forListeningPort());
    final UUID conversation = UUID.randomUUID(), group = UUID.randomUUID();
    final HttpClient http = HttpClient.newHttpClient();

    @Test void liveBroadcastDuplicatesAndRecoveryAcrossTwoInstances() throws Exception {
        var jdbc = new JdbcTemplate(new DriverManagerDataSource(DB.getJdbcUrl(), DB.getUsername(), DB.getPassword()));
        jdbc.execute("CREATE ROLE anon"); jdbc.execute("CREATE ROLE authenticated");
        jdbc.execute("CREATE TABLE profiles (id UUID PRIMARY KEY)");
        jdbc.execute("CREATE TABLE event_groups (id UUID PRIMARY KEY)");
        Path root = Path.of("").toAbsolutePath();
        while (root != null && !root.resolve("supabase/migrations").toFile().isDirectory()) root = root.getParent();
        for (String file : List.of("20261110000000_conversations_and_messages.sql", "20261116000000_message_sending.sql", "20261116000001_message_outbox.sql"))
            new ResourceDatabasePopulator(new FileSystemResource(root.resolve("supabase/migrations/" + file))).execute(jdbc.getDataSource());
        jdbc.update("INSERT INTO profiles VALUES (?)", UUID.fromString(TestTokens.USER));
        jdbc.update("INSERT INTO event_groups VALUES (?)", group);
        jdbc.update("INSERT INTO conversations (id, event_group_id) VALUES (?, ?)", conversation, group);
        try (var first = start(); var second = start()) {
            ready(first, second);
            var a = new Probe(); var b = new Probe();
            try (var sa = connect(first, a); var sb = connect(second, b)) {
                UUID retryId = UUID.randomUUID();
                try (var threads = Executors.newFixedThreadPool(2)) {
                    var x = threads.submit(() -> send(first, retryId, "live-message"));
                    var y = threads.submit(() -> send(second, retryId, "live-message"));
                    assertThat(List.of(x.get().statusCode(), y.get().statusCode())).containsExactlyInAnyOrder(200, 201);
                }
                assertThat(a.frames.poll(10, SECONDS)).contains("message.created", "live-message");
                assertThat(b.frames.poll(10, SECONDS)).contains("message.created", "live-message");
                await().atMost(10, SECONDS).until(() -> jdbc.queryForObject("SELECT COUNT(*) FROM message_outbox", Integer.class) == 0);
                assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM messages", Integer.class)).isEqualTo(1);
                assertThat(a.frames.poll(500, TimeUnit.MILLISECONDS)).isNull();
                assertThat(b.frames.poll(500, TimeUnit.MILLISECONDS)).isNull();
                assertThat(send(second, retryId, "different-text").statusCode()).isEqualTo(409);
                assertThat(BROKER.execInContainer("rabbitmqctl", "stop_app").getExitCode()).isZero();
                assertThat(send(first, UUID.randomUUID(), "during-outage").statusCode()).isEqualTo(201);
                await().atMost(15, SECONDS).until(() -> jdbc.queryForObject("SELECT COALESCE(MAX(attempts),0) FROM message_outbox", Integer.class) > 0);
                assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM messages", Integer.class)).isEqualTo(2);
                // Hold the queued event until subscribers have reconnected: topics have no offline delivery.
                jdbc.update("UPDATE message_outbox SET available_at = NOW() + INTERVAL '10 minutes'");
                assertThat(BROKER.execInContainer("rabbitmqctl", "start_app").getExitCode()).isZero();
                ready(first, second);
                var recoveredA = new Probe(); var recoveredB = new Probe();
                try (var ra = connect(first, recoveredA); var rb = connect(second, recoveredB)) {
                    jdbc.update("UPDATE message_outbox SET available_at = NOW()");
                    assertThat(recoveredA.frames.poll(15, SECONDS)).contains("during-outage");
                    assertThat(recoveredB.frames.poll(15, SECONDS)).contains("during-outage");
                    await().atMost(10, SECONDS).until(() -> jdbc.queryForObject("SELECT COUNT(*) FROM message_outbox", Integer.class) == 0);
                    assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM messages", Integer.class)).isEqualTo(2);
                    jdbc.update("UPDATE messaging_send_buckets SET tokens = 0, refilled_at = clock_timestamp() + INTERVAL '1 hour'");
                    var limited = send(second, UUID.randomUUID(), "rate-limited");
                    assertThat(limited.statusCode()).isEqualTo(429);
                    assertThat(limited.headers().firstValue("Retry-After")).contains("1");
                }
            }
        }
    }
    ServletWebServerApplicationContext start() {
        return (ServletWebServerApplicationContext) new SpringApplicationBuilder(App.class).run(
                "--server.port=0", "--server.shutdown=immediate", "--app.websocket.enabled=true",
                "--app.broker.host=" + BROKER.getHost(), "--app.broker.port=" + BROKER.getMappedPort(61613),
                "--app.broker.virtual-host=/", "--app.broker.username=integration", "--app.broker.password=integration-only",
                "--MESSAGING_TOKEN_SECRET=" + TestTokens.SECRET,
                "--spring.datasource.url=" + DB.getJdbcUrl(), "--spring.datasource.username=" + DB.getUsername(),
                "--spring.datasource.password=" + DB.getPassword(), "--spring.datasource.driver-class-name=org.postgresql.Driver");
    }
    void ready(ServletWebServerApplicationContext a, ServletWebServerApplicationContext b) {
        await().atMost(30, SECONDS).until(() -> a.getBean(StompBrokerRelayMessageHandler.class).isBrokerAvailable()
                && b.getBean(StompBrokerRelayMessageHandler.class).isBrokerAvailable());
    }
    HttpResponse<String> send(ServletWebServerApplicationContext app, UUID retryId, String body) throws Exception {
        return http.send(HttpRequest.newBuilder(URI.create("http://localhost:" + app.getWebServer().getPort()
                + "/api/conversations/" + conversation + "/messages"))
                .header("Authorization", "Bearer " + TestTokens.token(TestTokens.USER)).header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString("{\"clientMessageId\":\"" + retryId + "\",\"body\":\"" + body + "\"}")).build(), HttpResponse.BodyHandlers.ofString());
    }
    WebSocketSession connect(ServletWebServerApplicationContext app, Probe probe) throws Exception {
        var socket = new StandardWebSocketClient().execute(probe, "ws://localhost:" + app.getWebServer().getPort() + "/ws").get(5, SECONDS);
        socket.sendMessage(new TextMessage("CONNECT\naccept-version:1.2\nheart-beat:0,0\nAuthorization:Bearer " + TestTokens.token(TestTokens.USER) + "\n\n\0"));
        assertThat(probe.frames.poll(5, SECONDS)).startsWith("CONNECTED");
        socket.sendMessage(new TextMessage("SUBSCRIBE\nid:chat\nack:auto\nreceipt:sub\ndestination:" + ConversationTopics.destination(conversation) + "\n\n\0"));
        assertThat(probe.frames.poll(5, SECONDS)).startsWith("RECEIPT");
        return socket;
    }
    static class Probe extends TextWebSocketHandler {
        final LinkedBlockingQueue<String> frames = new LinkedBlockingQueue<>();
        @Override protected void handleTextMessage(WebSocketSession session, TextMessage message) {
            if (!message.getPayload().isBlank()) frames.add(message.getPayload());
        }
    }
    @Configuration(proxyBeanMethods=false)
    @EnableAutoConfiguration
    @Import({WebSocketConfig.class, MessagingSecurityConfig.class, BrokerRelayHealthIndicator.class,
            MessagePublicationConfig.class, MessageController.class, MessageService.class, MessageWriter.class,
            MessageRepository.class, ConversationRepository.class, ChatAccessService.class, SendRateLimiter.class})
    static class App {
        @Bean @Primary CoreChatAccessClient fixtureCore() {
            var core = mock(CoreChatAccessClient.class);
            when(core.findGroupAccess(any(), any())).thenAnswer(call -> Optional.of(
                    new CoreChatAccessClient.AccessResponse(true, "open", OffsetDateTime.now().plusHours(1))));
            return core;
        }
    }
}
