package com.sociable.realtime;

import org.junit.jupiter.api.Test;
import org.springframework.boot.actuate.health.Status;
import org.springframework.messaging.simp.broker.BrokerAvailabilityEvent;

import static org.assertj.core.api.Assertions.assertThat;

class BrokerRelayHealthIndicatorTest {
    @Test
    void readinessTracksBrokerLossAndRecovery() {
        var health = new BrokerRelayHealthIndicator(true);
        assertThat(health.health().getStatus()).isEqualTo(Status.DOWN);
        health.onAvailabilityChanged(new BrokerAvailabilityEvent(true, this));
        assertThat(health.health().getStatus()).isEqualTo(Status.UP);
        health.onAvailabilityChanged(new BrokerAvailabilityEvent(false, this));
        assertThat(health.health().getStatus()).isEqualTo(Status.DOWN);
    }

    @Test
    void disabledWebSocketsDoNotRequireABroker() {
        assertThat(new BrokerRelayHealthIndicator(false).health().getStatus()).isEqualTo(Status.UP);
    }
}
