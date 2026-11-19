package com.sociable.config;

import com.sociable.repository.ConversationRepository;
import com.sociable.service.ConversationRetentionJob;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.*;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.transaction.PlatformTransactionManager;

@Configuration(proxyBeanMethods = false)
@EnableScheduling
@ConditionalOnProperty(name = "app.chat.retention.enabled", havingValue = "true", matchIfMissing = true)
public class ConversationRetentionConfig {
    @Bean
    public ConversationRetentionJob conversationRetentionJob(ConversationRepository conversations,
            PlatformTransactionManager transactions) {
        return new ConversationRetentionJob(conversations, transactions);
    }
}
