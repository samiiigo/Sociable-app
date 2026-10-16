package com.sociable.dto;

public record UpdateProfileRequest(
        String username,
        String firstName,
        String lastName,
        String bio,
        String[] interests
) {}
