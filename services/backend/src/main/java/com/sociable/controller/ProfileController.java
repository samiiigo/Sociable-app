package com.sociable.controller;

import com.sociable.dto.UpdateProfileRequest;
import com.sociable.model.Profile;
import com.sociable.service.ProfileService;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.util.UUID;

@RestController
@RequestMapping("/api/profiles")
@RequiredArgsConstructor
public class ProfileController {

    private final ProfileService profileService;

    @GetMapping
    public Page<Profile> getProfiles(
            @RequestParam(required = false) String username,
            @PageableDefault(size = 20) Pageable pageable) {
        return profileService.getProfiles(username, pageable);
    }

    @GetMapping("/{id}")
    public ResponseEntity<Profile> getProfile(@PathVariable UUID id) {
        return profileService.getProfile(id)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    @PatchMapping("/{id}")
    public ResponseEntity<Profile> updateProfile(
            @PathVariable UUID id,
            @RequestBody UpdateProfileRequest request) {
        requireOwnProfile(id);
        Profile updated = profileService.updateProfile(id, request);
        return ResponseEntity.ok(updated);
    }

    @PostMapping("/{id}/avatar")
    public ResponseEntity<Profile> uploadAvatar(
            @PathVariable UUID id,
            @RequestParam("file") MultipartFile file) {
        requireOwnProfile(id);
        Profile updated = profileService.updateAvatar(id, file);
        return ResponseEntity.ok(updated);
    }

    private void requireOwnProfile(UUID profileId) {
        Authentication authentication =
                SecurityContextHolder.getContext().getAuthentication();

        if (authentication == null
                || !authentication.isAuthenticated()
                || authentication.getName() == null) {
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED, "Authentication required");
        }

        UUID authenticatedUserId;

        try {
            authenticatedUserId = UUID.fromString(authentication.getName());
        } catch (IllegalArgumentException exception) {
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED, "Invalid authenticated user");
        }

        if (!authenticatedUserId.equals(profileId)) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "You can only modify your own profile");
        }
    }
}
