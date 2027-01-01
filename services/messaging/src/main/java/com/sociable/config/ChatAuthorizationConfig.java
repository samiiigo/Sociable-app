package com.sociable.config;

import com.sociable.service.CoreChatAccessClient;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration(proxyBeanMethods = false)

public class ChatAuthorizationConfig {
    @Bean
    public CoreChatAccessClient coreChatAccessClient(@Value("${CORE_INTERNAL_URL:http://localhost:8080}") String baseUrl,
            @Value("${MESSAGING_SERVICE_KEY:}") String serviceKey) {
        return new CoreChatAccessClient(baseUrl, serviceKey);
    }
}
