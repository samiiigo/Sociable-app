package com.sociable.config;

import org.junit.jupiter.api.Test;
import org.springframework.mock.web.*;
import java.util.concurrent.atomic.AtomicBoolean;
import static org.assertj.core.api.Assertions.*;

class MessageBodyLimitFilterTest {
    @Test void boundsUnknownLengthRequestsAndPreservesNormalBody() throws Exception {
        for (int size : new int[] {20, 16385}) {
            var request = new MockHttpServletRequest("POST", "/api/conversations/test/messages") {
                @Override public long getContentLengthLong() { return -1; }
                @Override public int getContentLength() { return -1; }
            };
            request.setContent(new byte[size]);
            var response = new MockHttpServletResponse();
            var forwarded = new AtomicBoolean();
            new MessageBodyLimitFilter().doFilter(request, response, (wrapped, result) -> {
                forwarded.set(true);
                assertThat(wrapped.getInputStream().readAllBytes()).hasSize(size);
            });
            assertThat(forwarded.get()).isEqualTo(size == 20);
            assertThat(response.getStatus()).isEqualTo(size == 20 ? 200 : 413);
        }
    }
}
