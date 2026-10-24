package com.sociable.controller;

import com.sociable.dto.UpdateProfileRequest;
import com.sociable.model.Profile;
import com.sociable.service.ProfileService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.UUID;

@RestController
@RequestMapping("/api/profiles")
@RequiredArgsConstructor
public class ProfileController {

    private final ProfileService profileService;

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
        Profile updated = profileService.updateProfile(id, request);
        return ResponseEntity.ok(updated);
    }

    @PostMapping("/{id}/avatar")
    public ResponseEntity<Profile> uploadAvatar(
            @PathVariable UUID id,
            @RequestParam("file") MultipartFile file) {
        Profile updated = profileService.updateAvatar(id, file);
        return ResponseEntity.ok(updated);
    }
}
