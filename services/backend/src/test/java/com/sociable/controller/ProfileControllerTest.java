package com.sociable.controller;

import com.sociable.config.SecurityConfig;
import com.sociable.model.AuthSession;
import com.sociable.model.Profile;
import com.sociable.service.AuthService;
import com.sociable.service.ProfileService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.context.annotation.Import;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@WebMvcTest(ProfileController.class)
@Import(SecurityConfig.class)
class ProfileControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @MockBean
    private ProfileService profileService;

    @MockBean
    private AuthService authService;

    private static final UUID TEST_USER_ID = UUID.randomUUID();

    private Profile sampleProfile() {
        return Profile.builder()
                .id(UUID.randomUUID())
                .username("john_doe")
                .firstName("John")
                .lastName("Doe")
                .bio("Hello")
                .build();
    }

    private Profile ownProfile() {
        return Profile.builder()
                .id(TEST_USER_ID)
                .username("john_doe")
                .firstName("John")
                .lastName("Doe")
                .bio("Hello")
                .build();
    }

    private static SecurityContext mockSecurityContext() {
        SecurityContext context = SecurityContextHolder.createEmptyContext();
        context.setAuthentication(
                UsernamePasswordAuthenticationToken.authenticated(
                        TEST_USER_ID.toString(), null, List.of()
                )
        );
        return context;
    }

    private static AuthSession mockAuthSession() {
        return new AuthSession(
                TEST_USER_ID,
                "test@example.com",
                "fake-access-token",
                "fake-refresh-token",
                Instant.now().plusSeconds(3600)
        );
    }

    // GET /api/profiles (list)

    @Test
    void getProfiles_returns200WithPage() throws Exception {
        Page<Profile> page = new PageImpl<>(List.of(sampleProfile()));
        when(profileService.getProfiles(any(), any(Pageable.class))).thenReturn(page);

        mockMvc.perform(get("/api/profiles")
                        .sessionAttr(HttpSessionSecurityContextRepository.SPRING_SECURITY_CONTEXT_KEY, mockSecurityContext())
                        .sessionAttr(AuthSession.class.getName(), mockAuthSession()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content.length()").value(1))
                .andExpect(jsonPath("$.totalElements").value(1));
    }

    @Test
    void getProfiles_returns401_whenNotAuthenticated() throws Exception {
        mockMvc.perform(get("/api/profiles"))
                .andExpect(status().isUnauthorized());
    }

    // GET /api/profiles/{id}

    @Test
    void getProfile_returns200_whenFound() throws Exception {
        Profile profile = sampleProfile();
        when(profileService.getProfile(profile.getId())).thenReturn(Optional.of(profile));

        mockMvc.perform(get("/api/profiles/{id}", profile.getId())
                        .sessionAttr(HttpSessionSecurityContextRepository.SPRING_SECURITY_CONTEXT_KEY, mockSecurityContext())
                        .sessionAttr(AuthSession.class.getName(), mockAuthSession()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.firstName").value("John"))
                .andExpect(jsonPath("$.lastName").value("Doe"));
    }

    @Test
    void getProfile_returns404_whenNotFound() throws Exception {
        UUID id = UUID.randomUUID();
        when(profileService.getProfile(id)).thenReturn(Optional.empty());

        mockMvc.perform(get("/api/profiles/{id}", id)
                        .sessionAttr(HttpSessionSecurityContextRepository.SPRING_SECURITY_CONTEXT_KEY, mockSecurityContext())
                        .sessionAttr(AuthSession.class.getName(), mockAuthSession()))
                .andExpect(status().isNotFound());
    }

    @Test
    void getProfile_returns401_whenNotAuthenticated() throws Exception {
        mockMvc.perform(get("/api/profiles/{id}", UUID.randomUUID()))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void getProfile_returns400_whenIdIsNotValidUUID() throws Exception {
        mockMvc.perform(get("/api/profiles/not-a-uuid")
                        .sessionAttr(HttpSessionSecurityContextRepository.SPRING_SECURITY_CONTEXT_KEY, mockSecurityContext())
                        .sessionAttr(AuthSession.class.getName(), mockAuthSession()))
                .andExpect(status().isBadRequest());
    }

    // PATCH /api/profiles/{id}

    @Test
    void updateProfile_returns200_withUpdatedProfile() throws Exception {
        Profile profile = ownProfile();
        when(profileService.updateProfile(eq(profile.getId()), any())).thenReturn(profile);

        mockMvc.perform(patch("/api/profiles/{id}", profile.getId())
                        .sessionAttr(HttpSessionSecurityContextRepository.SPRING_SECURITY_CONTEXT_KEY, mockSecurityContext())
                        .sessionAttr(AuthSession.class.getName(), mockAuthSession())
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "firstName": "John", "lastName": "Doe" }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.firstName").value("John"));
    }

    @Test
    void updateProfile_returns403_whenNotOwnProfile() throws Exception {
        UUID otherUserProfileId = UUID.randomUUID();

        mockMvc.perform(patch("/api/profiles/{id}", otherUserProfileId)
                        .sessionAttr(HttpSessionSecurityContextRepository.SPRING_SECURITY_CONTEXT_KEY, mockSecurityContext())
                        .sessionAttr(AuthSession.class.getName(), mockAuthSession())
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "firstName": "Mallory" }
                                """))
                .andExpect(status().isForbidden());
    }

    @Test
    void updateProfile_returns404_whenProfileNotFound() throws Exception {
        when(profileService.updateProfile(eq(TEST_USER_ID), any()))
                .thenThrow(new ResponseStatusException(HttpStatus.NOT_FOUND, "Profile not found"));

        mockMvc.perform(patch("/api/profiles/{id}", TEST_USER_ID)
                        .sessionAttr(HttpSessionSecurityContextRepository.SPRING_SECURITY_CONTEXT_KEY, mockSecurityContext())
                        .sessionAttr(AuthSession.class.getName(), mockAuthSession())
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isNotFound());
    }

    @Test
    void updateProfile_returns401_whenNotAuthenticated() throws Exception {
        mockMvc.perform(patch("/api/profiles/{id}", UUID.randomUUID())
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void updateProfile_returns400_whenBodyIsMalformed() throws Exception {
        mockMvc.perform(patch("/api/profiles/{id}", TEST_USER_ID)
                        .sessionAttr(HttpSessionSecurityContextRepository.SPRING_SECURITY_CONTEXT_KEY, mockSecurityContext())
                        .sessionAttr(AuthSession.class.getName(), mockAuthSession())
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{broken"))
                .andExpect(status().isBadRequest());
    }

    // POST /api/profiles/{id}/avatar

    @Test
    void uploadAvatar_returns200_whenValid() throws Exception {
        Profile profile = ownProfile();
        when(profileService.updateAvatar(eq(profile.getId()), any())).thenReturn(profile);

        mockMvc.perform(multipart("/api/profiles/{id}/avatar", profile.getId())
                        .file("file", "fake-image-bytes".getBytes())
                        .sessionAttr(HttpSessionSecurityContextRepository.SPRING_SECURITY_CONTEXT_KEY, mockSecurityContext())
                        .sessionAttr(AuthSession.class.getName(), mockAuthSession())
                        .with(csrf()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.firstName").value("John"));
    }

    @Test
    void uploadAvatar_returns403_whenNotOwnProfile() throws Exception {
        UUID otherUserProfileId = UUID.randomUUID();

        mockMvc.perform(multipart("/api/profiles/{id}/avatar", otherUserProfileId)
                        .file("file", "fake-image-bytes".getBytes())
                        .sessionAttr(HttpSessionSecurityContextRepository.SPRING_SECURITY_CONTEXT_KEY, mockSecurityContext())
                        .sessionAttr(AuthSession.class.getName(), mockAuthSession())
                        .with(csrf()))
                .andExpect(status().isForbidden());
    }

    @Test
    void uploadAvatar_returns401_whenNotAuthenticated() throws Exception {
        mockMvc.perform(multipart("/api/profiles/{id}/avatar", UUID.randomUUID())
                        .file("file", "fake-image-bytes".getBytes())
                        .with(csrf()))
                .andExpect(status().isUnauthorized());
    }
}
