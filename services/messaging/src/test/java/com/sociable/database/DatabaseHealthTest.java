package com.sociable.database;

import com.sociable.config.MessagingSecurityConfig;
import com.sociable.realtime.BrokerRelayHealthIndicator;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.autoconfigure.EnableAutoConfiguration;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.SpyBean;
import com.zaxxer.hikari.HikariDataSource;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Import;
import org.springframework.test.web.servlet.MockMvc;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
import static org.mockito.Mockito.*;

@SpringBootTest(classes = DatabaseHealthTest.TestApp.class, properties = {
        "app.websocket.enabled=false", "spring.datasource.url=jdbc:h2:mem:db-health;DB_CLOSE_DELAY=-1",
        "MESSAGING_TOKEN_SECRET=MDEyMzQ1Njc4OWFiY2RlZjAxMjM0NTY3ODlhYmNkZWY=",
        "spring.datasource.driver-class-name=org.h2.Driver", "spring.datasource.username=sa", "spring.datasource.password=" })
@AutoConfigureMockMvc
class DatabaseHealthTest {
    @Autowired MockMvc mvc;
    @SpyBean HikariDataSource datasource;
    @Test void databaseOutageRemovesReadinessWithoutFailingLiveness() throws Exception {
        mvc.perform(get("/actuator/health/database")).andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("UP")).andExpect(jsonPath("$.components").doesNotExist());
        mvc.perform(get("/actuator/health/readiness")).andExpect(status().isOk());
        doThrow(new java.sql.SQLException("Simulated database outage")).when(datasource).getConnection();
        try {
            mvc.perform(get("/actuator/health/database")).andExpect(status().isServiceUnavailable())
                    .andExpect(jsonPath("$.status").value("DOWN"));
            mvc.perform(get("/actuator/health/readiness")).andExpect(status().isServiceUnavailable());
            mvc.perform(get("/actuator/health/liveness")).andExpect(status().isOk());
        } finally { reset(datasource); }
    }
    @Configuration(proxyBeanMethods = false)
    @EnableAutoConfiguration
    @Import({MessagingSecurityConfig.class, BrokerRelayHealthIndicator.class})
    static class TestApp { }
}
