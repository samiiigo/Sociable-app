package com.sociable.service;

import com.sociable.dto.UpdateProfileRequest;
import com.sociable.model.Profile;
import com.sociable.repository.ProfileRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class ProfileServiceTest {

    @Mock
    private ProfileRepository profileRepository;

    @Mock
    private SupabaseStorageService storageService;

    @InjectMocks
    private ProfileService profileService;

    private Profile sampleProfile() {
        return Profile.builder()
                .id(UUID.randomUUID())
                .username("john_doe")
                .firstName("John")
                .lastName("Doe")
                .bio("Hello")
                .build();
    }

    // getProfiles

    @Test
    void getProfiles_returnsPage() {
        Pageable pageable = PageRequest.of(0, 20);
        Page<Profile> page = new PageImpl<>(List.of(sampleProfile()));
        when(profileRepository.findByFilters(null, pageable)).thenReturn(page);

        Page<Profile> result = profileService.getProfiles(null, pageable);

        assertThat(result.getContent()).hasSize(1);
    }

    @Test
    void getProfiles_passesUsernameFilterToRepository() {
        Pageable pageable = PageRequest.of(0, 20);
        Page<Profile> page = new PageImpl<>(List.of(sampleProfile()));
        when(profileRepository.findByFilters("john_doe", pageable)).thenReturn(page);

        profileService.getProfiles("john_doe", pageable);

        verify(profileRepository).findByFilters("john_doe", pageable);
    }

    // getProfile

    @Test
    void getProfile_returnsProfile_whenFound() {
        Profile profile = sampleProfile();
        when(profileRepository.findById(profile.getId())).thenReturn(Optional.of(profile));

        Optional<Profile> result = profileService.getProfile(profile.getId());

        assertThat(result).isPresent();
        assertThat(result.get().getFirstName()).isEqualTo("John");
    }

    @Test
    void getProfile_returnsEmpty_whenNotFound() {
        UUID id = UUID.randomUUID();
        when(profileRepository.findById(id)).thenReturn(Optional.empty());

        assertThat(profileService.getProfile(id)).isEmpty();
    }

    // updateProfile

    @Test
    void updateProfile_updatesOnlyNonNullFields() {
        Profile profile = sampleProfile();
        when(profileRepository.findById(profile.getId())).thenReturn(Optional.of(profile));
        when(profileRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));

        UpdateProfileRequest request = new UpdateProfileRequest(null, "Jane", null, null, null);

        Profile result = profileService.updateProfile(profile.getId(), request);

        assertThat(result.getFirstName()).isEqualTo("Jane");
        assertThat(result.getLastName()).isEqualTo("Doe");
        assertThat(result.getUsername()).isEqualTo("john_doe");
    }

    @Test
    void updateProfile_updatesAllFields_whenAllProvided() {
        Profile profile = sampleProfile();
        when(profileRepository.findById(profile.getId())).thenReturn(Optional.of(profile));
        when(profileRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));

        UpdateProfileRequest request = new UpdateProfileRequest(
                "jane_doe", "Jane", "Smith", "Updated bio", new String[]{"music"}
        );

        Profile result = profileService.updateProfile(profile.getId(), request);

        assertThat(result.getUsername()).isEqualTo("jane_doe");
        assertThat(result.getFirstName()).isEqualTo("Jane");
        assertThat(result.getLastName()).isEqualTo("Smith");
        assertThat(result.getBio()).isEqualTo("Updated bio");
        assertThat(result.getInterests()).containsExactly("music");
        verify(profileRepository).save(profile);
    }

    @Test
    void updateProfile_throws404_whenProfileNotFound() {
        UUID id = UUID.randomUUID();
        when(profileRepository.findById(id)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> profileService.updateProfile(
                id, new UpdateProfileRequest(null, null, null, null, null)))
                .isInstanceOf(ResponseStatusException.class);
    }

    @Test
    void updateProfile_throws409_whenUsernameIsTaken() {
        Profile profile = sampleProfile();
        when(profileRepository.findById(profile.getId())).thenReturn(Optional.of(profile));
        when(profileRepository.save(any())).thenThrow(new DataIntegrityViolationException("duplicate key"));

        assertThatThrownBy(() -> profileService.updateProfile(
                profile.getId(), new UpdateProfileRequest("taken_username", null, null, null, null)))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode().value()).isEqualTo(409));
    }

    // updateAvatar

    @Test
    void updateAvatar_savesUrlAndReturnsProfile() {
        Profile profile = sampleProfile();
        MultipartFile file = new MockMultipartFile(
                "file", "pic.png", "image/png", "image-bytes".getBytes());
        String uploadedUrl = "http://localhost:54321/storage/v1/object/public/avatars/"
                + profile.getId() + "/pic.png";

        when(profileRepository.findById(profile.getId())).thenReturn(Optional.of(profile));
        when(storageService.uploadAvatar(profile.getId(), file)).thenReturn(uploadedUrl);
        when(profileRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));

        Profile result = profileService.updateAvatar(profile.getId(), file);

        assertThat(result.getAvatarUrl()).isEqualTo(uploadedUrl);
        verify(storageService).uploadAvatar(profile.getId(), file);
        verify(profileRepository).save(profile);
    }

    @Test
    void updateAvatar_throws404_whenProfileNotFound() {
        UUID id = UUID.randomUUID();
        MultipartFile file = new MockMultipartFile(
                "file", "pic.png", "image/png", "image-bytes".getBytes());
        when(profileRepository.findById(id)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> profileService.updateAvatar(id, file))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode().value()).isEqualTo(404));

        verify(storageService, never()).uploadAvatar(any(), any());
    }
}
