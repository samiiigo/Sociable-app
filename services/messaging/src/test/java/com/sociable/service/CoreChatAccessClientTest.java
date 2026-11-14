package com.sociable.service;

import com.sun.net.httpserver.HttpServer;
import org.junit.jupiter.api.*;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicReference;
import static org.assertj.core.api.Assertions.*;

class CoreChatAccessClientTest {
    HttpServer server;
    String url;
    final UUID conversation = UUID.randomUUID(), user = UUID.randomUUID();
    final AtomicReference<String> key = new AtomicReference<>(), path = new AtomicReference<>();
    void response(int status, String body, long delay) throws Exception {
        server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/", exchange -> {
            key.set(exchange.getRequestHeaders().getFirst("X-Service-Key"));
            path.set(exchange.getRequestURI().getPath());
            try { Thread.sleep(delay); } catch (InterruptedException exception) { Thread.currentThread().interrupt(); }
            byte[] bytes = body.getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().set("Content-Type", "application/json");
            if (status == 302) exchange.getResponseHeaders().set("Location", "http://127.0.0.1:1/leak");
            try { exchange.sendResponseHeaders(status, bytes.length); exchange.getResponseBody().write(bytes); }
            finally { exchange.close(); }
        });
        server.start();
        url = "http://127.0.0.1:" + server.getAddress().getPort();
    }
    @AfterEach void cleanup() { if (server != null) server.stop(0); }
    @Test void suppliesConversationUserAndSeparateServiceCredential() throws Exception {
        response(200, "{\"allowed\":true}", 0);
        assertThat(new CoreChatAccessClient(url, "service-key").canAccess(conversation, user)).isTrue();
        assertThat(key.get()).isEqualTo("service-key");
        assertThat(path.get()).isEqualTo("/internal/conversations/" + conversation + "/members/" + user + "/chat-access");
    }
    @Test void malformedAndNegativeResponsesDenyAccess() throws Exception {
        response(200, "{\"allowed\":false}", 0);
        assertThat(new CoreChatAccessClient(url, "service-key").canAccess(conversation, user)).isFalse();
        server.stop(0);
        response(200, "not-json", 0);
        assertThat(new CoreChatAccessClient(url, "service-key").canAccess(conversation, user)).isFalse();
    }
    @Test void errorsAndRedirectsDenyAccess() throws Exception {
        response(503, "{}", 0);
        assertThat(new CoreChatAccessClient(url, "service-key").canAccess(conversation, user)).isFalse();
        server.stop(0);
        response(302, "{}", 0);
        assertThat(new CoreChatAccessClient(url, "service-key").canAccess(conversation, user)).isFalse();
    }
    @Test void timesOutAndDeniesAccessWhenCoreDoesNotRespond() throws Exception {
        response(200, "{\"allowed\":true}", 3000);
        assertThat(new CoreChatAccessClient(url, "service-key").canAccess(conversation, user)).isFalse();
    }
    @Test void missingCredentialFailsWithoutContactingCore() {
        assertThat(new CoreChatAccessClient("http://127.0.0.1:1", "").canAccess(conversation, user)).isFalse();
    }
}
