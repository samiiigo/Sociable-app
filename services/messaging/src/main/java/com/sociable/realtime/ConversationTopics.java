package com.sociable.realtime;

import java.util.UUID;

/** RabbitMQ topics require a single topic name; nested slash segments are invalid. */
public final class ConversationTopics {
    public static final String PREFIX = "/topic/conversations.";
    private ConversationTopics() { }
    public static String destination(UUID conversationId) { return PREFIX + conversationId; }
}
