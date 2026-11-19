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
    final UUID group = UUID.randomUUID(), user = UUID.randomUUID();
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
        response(200, "{\"member\":true,\"groupStatus\":\"open\"}", 0);
        assertThat(new CoreChatAccessClient(url, "service-key").findGroupAccess(group, user)).isPresent();
        assertThat(key.get()).isEqualTo("service-key");
        assertThat(path.get()).isEqualTo("/internal/groups/" + group + "/members/" + user + "/access-context");
    }
    @Test void malformedAndNegativeResponsesDenyAccess() throws Exception {
        response(200, "null", 0);
        assertThat(new CoreChatAccessClient(url, "service-key").findGroupAccess(group, user)).isEmpty();
        server.stop(0);
        response(200, "not-json", 0);
        assertThat(new CoreChatAccessClient(url, "service-key").findGroupAccess(group, user)).isEmpty();
    }
    @Test void errorsAndRedirectsDenyAccess() throws Exception {
        response(503, "{}", 0);
        assertThat(new CoreChatAccessClient(url, "service-key").findGroupAccess(group, user)).isEmpty();
        server.stop(0);
        response(302, "{}", 0);
        assertThat(new CoreChatAccessClient(url, "service-key").findGroupAccess(group, user)).isEmpty();
    }
    @Test void timesOutAndDeniesAccessWhenCoreDoesNotRespond() throws Exception {
        response(200, "{\"member\":true,\"groupStatus\":\"open\"}", 3000);
        assertThat(new CoreChatAccessClient(url, "service-key").findGroupAccess(group, user)).isEmpty();
    }
    @Test void missingCredentialFailsWithoutContactingCore() {
        assertThat(new CoreChatAccessClient("http://127.0.0.1:1", "").findGroupAccess(group, user)).isEmpty();
    }
}
