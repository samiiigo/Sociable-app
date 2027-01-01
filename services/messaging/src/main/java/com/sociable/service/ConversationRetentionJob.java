package com.sociable.service;

import com.sociable.repository.ConversationRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

public class ConversationRetentionJob {
    private static final Logger log = LoggerFactory.getLogger(ConversationRetentionJob.class);
    private final ConversationRepository conversations;
    private final TransactionTemplate transaction;
    public ConversationRetentionJob(ConversationRepository conversations, PlatformTransactionManager transactions) {
        this.conversations = conversations;
        this.transaction = new TransactionTemplate(transactions);
    }

    @Scheduled(fixedDelayString = "${app.chat.retention.interval-ms:60000}")
    public void cleanup() {
        try {
            for (int i = 0; i < 10; i++) {
                int deleted = transaction.execute(status -> conversations.deleteExpiredBatch());
                if (deleted < 100) { return; }
            }
        } catch (RuntimeException exception) {
            log.warn("Expired conversation cleanup unavailable; will retry next interval");
        }
    }
}
