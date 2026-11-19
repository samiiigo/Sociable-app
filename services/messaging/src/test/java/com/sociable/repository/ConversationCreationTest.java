package com.sociable.repository;

import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.springframework.jdbc.support.JdbcTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.*;
import java.util.UUID;
import java.util.concurrent.*;
import static org.assertj.core.api.Assertions.*;

@Testcontainers(disabledWithoutDocker = true)
class ConversationCreationTest {
    @Container static final PostgreSQLContainer<?> POSTGRES = new PostgreSQLContainer<>("postgres:17-alpine");

    @Test void concurrentOpensCreateExactlyOneConversationAndKeepItsId() throws Exception {
        var datasource = new DriverManagerDataSource(POSTGRES.getJdbcUrl(), POSTGRES.getUsername(), POSTGRES.getPassword());
        var jdbc = new JdbcTemplate(datasource);
        jdbc.execute("CREATE TABLE conversations (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), "
                + "event_group_id UUID NOT NULL UNIQUE, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW())");
        var repository = new ConversationRepository(jdbc);
        var transaction = new TransactionTemplate(new JdbcTransactionManager(datasource));
        var group = UUID.randomUUID();
        var start = new CountDownLatch(1);
        try (var workers = Executors.newFixedThreadPool(2)) {
            Callable<UUID> open = () -> {
                start.await();
                return transaction.execute(status -> repository.getOrCreate(group).id());
            };
            var first = workers.submit(open); var second = workers.submit(open);
            start.countDown();
            UUID id = first.get(15, TimeUnit.SECONDS);
            assertThat(second.get(15, TimeUnit.SECONDS)).isEqualTo(id);
            assertThat(repository.getOrCreate(group).id()).isEqualTo(id);
            assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM conversations", Integer.class)).isEqualTo(1);
        }
    }
}
