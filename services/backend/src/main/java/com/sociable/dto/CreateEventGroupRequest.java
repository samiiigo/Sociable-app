package com.sociable.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;

public record CreateEventGroupRequest(
        @NotBlank @Size(min = 3, max = 60) String name,
        @Size(max = 1000) String description,
        @JsonProperty("max_members") @NotNull @DecimalMin("2") @DecimalMax("100")
        @Digits(integer = 3, fraction = 0) BigDecimal maxMembers) {
    public CreateEventGroupRequest {
        name = name == null ? null : name.strip();
        description = description == null || description.isBlank() ? null : description.strip();
    }
}
