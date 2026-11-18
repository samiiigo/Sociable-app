package com.sociable.realtime;

import com.sociable.config.BrokerRelayProperties;
import org.springframework.messaging.simp.stomp.*;
import org.springframework.messaging.tcp.reactor.ReactorNettyTcpClient;
import org.springframework.scheduling.concurrent.ThreadPoolTaskScheduler;
import org.springframework.util.MimeTypeUtils;
import java.util.UUID;
import java.util.concurrent.*;

/** Publishes on a server-only broker connection and waits for a RabbitMQ confirmation. */
public class BrokerMessagePublisher implements AutoCloseable {
    private final ReactorNettyTcpStompClient client;
    private final BrokerRelayProperties broker;
    private final ThreadPoolTaskScheduler scheduler = new ThreadPoolTaskScheduler();
    private StompSession session;

    public BrokerMessagePublisher(BrokerRelayProperties broker) {
        this.broker = broker;
        scheduler.setThreadNamePrefix("message-publisher-");
        scheduler.initialize();
        var tcp = new ReactorNettyTcpClient<byte[]>(connection -> {
            var configured = connection.host(broker.host()).port(broker.port());
            return broker.tls() ? configured.secure() : configured;
        }, new StompReactorNettyCodec());
        client = new ReactorNettyTcpStompClient(tcp);
        client.setTaskScheduler(scheduler);
        client.setReceiptTimeLimit(3000);
        client.setDefaultHeartbeat(new long[] {10000, 10000});
    }

    public synchronized void publish(UUID conversation, UUID eventId, byte[] payload) throws Exception {
        try {
            if (session == null || !session.isConnected()) {
                var headers = new StompHeaders();
                headers.setHost(broker.virtualHost());
                headers.setLogin(broker.username());
                headers.setPasscode(broker.password());
                var connecting = client.connectAsync(headers, new StompSessionHandlerAdapter() { });
                try { session = connecting.get(3, TimeUnit.SECONDS); }
                catch (Exception exception) {
                    // A handshake finishing after the timeout must not leak a connection.
                    connecting.thenAccept(StompSession::disconnect);
                    throw exception;
                }
            }
            var headers = new StompHeaders();
            headers.setDestination(ConversationTopics.destination(conversation));
            headers.setContentType(MimeTypeUtils.APPLICATION_JSON);
            headers.setReceipt(eventId.toString());
            headers.set("persistent", "true");
            var confirmed = new CompletableFuture<Void>();
            var receipt = session.send(headers, payload);
            receipt.addReceiptTask(() -> confirmed.complete(null));
            receipt.addReceiptLostTask(() -> confirmed.completeExceptionally(new IllegalStateException("Broker receipt timeout")));
            confirmed.get(4, TimeUnit.SECONDS);
        } catch (Exception exception) {
            disconnect();
            throw exception;
        }
    }

    private void disconnect() {
        if (session != null) { try { session.disconnect(); } catch (RuntimeException ignored) { } }
        session = null;
    }

    @Override public synchronized void close() {
        disconnect();
        client.shutdown();
        scheduler.shutdown();
    }
}
