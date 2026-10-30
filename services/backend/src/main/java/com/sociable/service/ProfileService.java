package com.sociable.service;

import com.sociable.dto.UpdateProfileRequest;
import com.sociable.model.Profile;
import com.sociable.repository.ProfileRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.util.Optional;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class ProfileService {

    private final ProfileRepository profileRepository;
    private final SupabaseStorageService storageService;

    public Page<Profile> getProfiles(String username, Pageable pageable) {
        return profileRepository.findByFilters(username, pageable);
    }

    public Optional<Profile> getProfile(UUID id) {
        return profileRepository.findById(id);
    }

    @Transactional
    public Profile updateProfile(UUID id, UpdateProfileRequest request) {
        Profile profile = profileRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Profile not found"));

        if (request.username() != null)  profile.setUsername(request.username());
        if (request.firstName() != null) profile.setFirstName(request.firstName());
        if (request.lastName() != null)  profile.setLastName(request.lastName());
        if (request.bio() != null)       profile.setBio(request.bio());
        if (request.interests() != null) profile.setInterests(request.interests());

        try {
            return profileRepository.save(profile);
        } catch (DataIntegrityViolationException ex) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Username already taken");
        }
    }

    @Transactional
    public Profile updateAvatar(UUID id, MultipartFile file) {
        Profile profile = profileRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Profile not found"));

        String avatarUrl = storageService.uploadAvatar(id, file);
        profile.setAvatarUrl(avatarUrl);
        return profileRepository.save(profile);
    }
}
