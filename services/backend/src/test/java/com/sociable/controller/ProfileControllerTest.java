package com.sociable.controller;

import com.sociable.config.SecurityConfig;
import com.sociable.model.Profile;
import com.sociable.service.ProfileService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.web.server.ResponseStatusException;

import java.util.Optional;
import java.util.UUID;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@WebMvcTest(ProfileController.class)
@Import(SecurityConfig.class)
class ProfileControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @MockBean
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

    // GET /api/profiles/{id}

    @Test
    @WithMockUser
    void getProfile_returns200_whenFound() throws Exception {
        Profile profile = sampleProfile();
        when(profileService.getProfile(profile.getId())).thenReturn(Optional.of(profile));

        mockMvc.perform(get("/api/profiles/{id}", profile.getId()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.firstName").value("John"))
                .andExpect(jsonPath("$.lastName").value("Doe"));
    }

    @Test
    @WithMockUser
    void getProfile_returns404_whenNotFound() throws Exception {
        UUID id = UUID.randomUUID();
        when(profileService.getProfile(id)).thenReturn(Optional.empty());

        mockMvc.perform(get("/api/profiles/{id}", id))
                .andExpect(status().isNotFound());
    }

    @Test
    void getProfile_returns401_whenNotAuthenticated() throws Exception {
        mockMvc.perform(get("/api/profiles/{id}", UUID.randomUUID()))
                .andExpect(status().isUnauthorized());
    }

    // PATCH /api/profiles/{id}

    @Test
    @WithMockUser
    void updateProfile_returns200_withUpdatedProfile() throws Exception {
        Profile profile = sampleProfile();
        when(profileService.updateProfile(eq(profile.getId()), any())).thenReturn(profile);

        mockMvc.perform(patch("/api/profiles/{id}", profile.getId())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "firstName": "John", "lastName": "Doe" }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.firstName").value("John"));
    }

    @Test
    @WithMockUser
    void updateProfile_returns404_whenProfileNotFound() throws Exception {
        UUID id = UUID.randomUUID();
        when(profileService.updateProfile(eq(id), any()))
                .thenThrow(new ResponseStatusException(HttpStatus.NOT_FOUND, "Profile not found"));

        mockMvc.perform(patch("/api/profiles/{id}", id)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isNotFound());
    }

    @Test
    void updateProfile_returns401_whenNotAuthenticated() throws Exception {
        mockMvc.perform(patch("/api/profiles/{id}", UUID.randomUUID())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    @WithMockUser
    void getProfile_returns400_whenIdIsNotValidUUID() throws Exception {
        mockMvc.perform(get("/api/profiles/not-a-uuid"))
                .andExpect(status().isBadRequest());
    }

    @Test
    @WithMockUser
    void updateProfile_returns400_whenBodyIsMalformed() throws Exception {
        mockMvc.perform(patch("/api/profiles/{id}", UUID.randomUUID())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{broken"))
                .andExpect(status().isBadRequest());
    }
}
