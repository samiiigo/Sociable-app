package com.sociable.service;

import com.sociable.dto.SendMessageRequest;
import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;
import java.util.UUID;
import static org.assertj.core.api.Assertions.*;

class MessageValidationTest {
    @Test void requiresRetryIdAndBody() {
        assertThatThrownBy(() -> MessageService.validate(null)).isInstanceOf(ResponseStatusException.class);
        assertThatThrownBy(() -> MessageService.validate(new SendMessageRequest(null, "hello"))).isInstanceOf(ResponseStatusException.class);
        assertThatThrownBy(() -> MessageService.validate(new SendMessageRequest(UUID.randomUUID(), null))).isInstanceOf(ResponseStatusException.class);
        assertThatThrownBy(() -> MessageService.validate(new SendMessageRequest(UUID.randomUUID(), "hello\u0000"))).isInstanceOf(ResponseStatusException.class);
        assertThatThrownBy(() -> MessageService.validate(new SendMessageRequest(UUID.randomUUID(), "\uD800"))).isInstanceOf(ResponseStatusException.class);
    }
    @Test void acceptsExactlyTwoThousandCodePointsAndPreservesText() {
        assertThatCode(() -> MessageService.validate(new SendMessageRequest(UUID.randomUUID(), "😀".repeat(2000))))
                .doesNotThrowAnyException();
        assertThatThrownBy(() -> MessageService.validate(new SendMessageRequest(UUID.randomUUID(), "😀".repeat(2001))))
                .isInstanceOf(ResponseStatusException.class);
    }
}
