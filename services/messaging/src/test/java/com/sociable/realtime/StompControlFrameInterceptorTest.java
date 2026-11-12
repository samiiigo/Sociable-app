package com.sociable.realtime;

import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;
import org.springframework.messaging.Message;
import org.springframework.messaging.MessageDeliveryException;
import org.springframework.messaging.simp.SimpMessageHeaderAccessor;
import org.springframework.messaging.simp.SimpMessageType;
import org.springframework.messaging.support.MessageBuilder;
import org.springframework.messaging.support.ExecutorSubscribableChannel;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class StompControlFrameInterceptorTest {

    private final StompControlFrameInterceptor interceptor = new StompControlFrameInterceptor();
    private final ExecutorSubscribableChannel channel = new ExecutorSubscribableChannel();

    @ParameterizedTest
    @EnumSource(value = SimpMessageType.class, names = {"CONNECT", "HEARTBEAT", "DISCONNECT"})
    void preservesConnectionControlFrames(SimpMessageType type) {
        var message = message(type);

        assertThat(interceptor.preSend(message, channel)).isSameAs(message);
    }

    @ParameterizedTest
    @EnumSource(value = SimpMessageType.class,
            names = {"CONNECT", "HEARTBEAT", "DISCONNECT"}, mode = EnumSource.Mode.EXCLUDE)
    void rejectsOtherFrames(SimpMessageType type) {
        var message = message(type);

        assertThatThrownBy(() -> interceptor.preSend(message, channel))
                .isInstanceOfSatisfying(MessageDeliveryException.class,
                        exception -> assertThat(exception.getFailedMessage()).isSameAs(message))
                .hasMessageContaining("Only STOMP connection frames are supported");
    }

    private Message<byte[]> message(SimpMessageType type) {
        var headers = SimpMessageHeaderAccessor.create(type);
        headers.setSessionId("socket-1");
        return MessageBuilder.createMessage(new byte[0], headers.getMessageHeaders());
    }
}
