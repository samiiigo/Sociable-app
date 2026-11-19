package com.sociable.config;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.sociable.realtime.BrokerMessagePublisher;
import com.sociable.service.MessageOutboxWorker;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

@Configuration(proxyBeanMethods = false)
@ConditionalOnProperty(name = "app.websocket.enabled", havingValue = "true")
@EnableConfigurationProperties(BrokerRelayProperties.class)
@EnableScheduling
public class MessagePublicationConfig {
    @Bean(destroyMethod = "close")
    public BrokerMessagePublisher brokerMessagePublisher(BrokerRelayProperties broker) {
        return new BrokerMessagePublisher(broker);
    }

    @Bean
    public MessageOutboxWorker messageOutboxWorker(JdbcTemplate jdbc, PlatformTransactionManager transactions,
            BrokerMessagePublisher publisher, ObjectMapper json) {
        return new MessageOutboxWorker(jdbc, new TransactionTemplate(transactions), publisher, json);
    }
}
