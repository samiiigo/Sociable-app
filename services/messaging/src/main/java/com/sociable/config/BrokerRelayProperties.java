package com.sociable.config;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.validation.annotation.Validated;

@Validated
@ConfigurationProperties("app.broker")
public record BrokerRelayProperties(
        @NotBlank String host,
        @Min(1) @Max(65535) int port,
        @NotBlank String virtualHost,
        @NotBlank String username,
        @NotBlank String password,
        boolean tls) {
    // Avoid leaking the broker credential through generated record output.
    @Override
    public String toString() {
        return "BrokerRelayProperties[host=" + host + ", port=" + port + ", tls=" + tls + "]";
    }
}
