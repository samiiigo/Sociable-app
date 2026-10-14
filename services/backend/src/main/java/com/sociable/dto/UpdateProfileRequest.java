package com.sociable.dto;

public record UpdateProfileRequest(
        String username,
        String fullName,
        String avatarUrl,
        String bio,
        String[] interests
) {}
