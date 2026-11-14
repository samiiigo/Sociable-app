package com.sociable.realtime;

import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.testcontainers.containers.GenericContainer;
import org.testcontainers.containers.wait.strategy.Wait;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.utility.DockerImageName;
import org.testcontainers.images.builder.Transferable;

@Testcontainers(disabledWithoutDocker = true)
abstract class RabbitMqIntegrationSupport {
    @Container
    static final GenericContainer<?> RABBITMQ = new GenericContainer<>(DockerImageName.parse("rabbitmq:4.2-management"))
            .withEnv("RABBITMQ_DEFAULT_USER", "integration")
            .withEnv("RABBITMQ_DEFAULT_PASS", "integration-only")
            .withCopyToContainer(Transferable.of("[rabbitmq_management,rabbitmq_stomp].\n"),
                    "/etc/rabbitmq/enabled_plugins")
            .withExposedPorts(61613)
            .waitingFor(Wait.forListeningPort());

    @DynamicPropertySource
    static void brokerProperties(DynamicPropertyRegistry registry) {
        registry.add("app.broker.host", RABBITMQ::getHost);
        registry.add("app.broker.port", () -> RABBITMQ.getMappedPort(61613));
        registry.add("app.broker.username", () -> "integration");
        registry.add("app.broker.password", () -> "integration-only");
        registry.add("app.broker.virtual-host", () -> "/");
        registry.add("MESSAGING_TOKEN_SECRET", () -> TestTokens.SECRET);
        registry.add("spring.datasource.url", () -> "jdbc:h2:mem:broker-test;DB_CLOSE_DELAY=-1");
        registry.add("spring.datasource.driver-class-name", () -> "org.h2.Driver");
        registry.add("spring.datasource.username", () -> "sa");
        registry.add("spring.datasource.password", () -> "");
    }
}
