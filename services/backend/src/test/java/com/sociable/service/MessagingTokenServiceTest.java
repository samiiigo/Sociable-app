package com.sociable.service;

import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;
import java.util.UUID;
import static org.assertj.core.api.Assertions.*;

class MessagingTokenServiceTest {
    @Test void missingSecretDisablesIssuanceWithoutBreakingCoreStartup() {
        var service = new MessagingTokenService("");
        assertThatThrownBy(() -> service.issue(UUID.randomUUID())).isInstanceOfSatisfying(
                ResponseStatusException.class, error -> assertThat(error.getStatusCode().value()).isEqualTo(503));
    }
    @Test void rejectsWeakSecret() {
        assertThatThrownBy(() -> new MessagingTokenService("d2Vhaw==")).isInstanceOf(IllegalArgumentException.class);
    }
}
