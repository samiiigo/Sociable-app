package com.sociable.realtime;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.actuate.health.Health;
import org.springframework.boot.actuate.health.HealthIndicator;
import org.springframework.context.event.EventListener;
import org.springframework.messaging.simp.broker.BrokerAvailabilityEvent;
import org.springframework.stereotype.Component;

@Component("brokerRelay")
public class BrokerRelayHealthIndicator implements HealthIndicator {
    private final boolean enabled;
    private volatile boolean available;

    public BrokerRelayHealthIndicator(@Value("${app.websocket.enabled:false}") boolean enabled) {
        this.enabled = enabled;
    }

    @EventListener
    public void onAvailabilityChanged(BrokerAvailabilityEvent event) {
        available = event.isBrokerAvailable();
    }

    @Override
    public Health health() {
        return (!enabled || available ? Health.up() : Health.down()).build();
    }
}
