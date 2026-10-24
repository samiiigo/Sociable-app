package com.sociable.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;
import java.net.http.HttpClient;
import java.time.Duration;
import java.util.UUID;

@Service
public class SupabaseStorageService {

    private static final String BUCKET = "avatars";

    private final RestClient client;
    private final String supabaseUrl;
    private final boolean configured;

    public SupabaseStorageService(
            @Value("${supabase.url}") String supabaseUrl,
            @Value("${supabase.service-role-key:}") String serviceRoleKey) {

        this.configured = !serviceRoleKey.isBlank();
        this.supabaseUrl = supabaseUrl.replaceAll("/+$", "");

        HttpClient httpClient = HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(5))
                .build();

        JdkClientHttpRequestFactory requestFactory =
                new JdkClientHttpRequestFactory(httpClient);
        requestFactory.setReadTimeout(Duration.ofSeconds(30));

        this.client = RestClient.builder()
                .baseUrl(this.supabaseUrl + "/storage/v1")
                .requestFactory(requestFactory)
                .defaultHeader("Authorization", "Bearer " + serviceRoleKey)
                .build();
    }

    public String uploadAvatar(UUID profileId, MultipartFile file) {
        if (!configured) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,
                    "Storage is not configured — set SUPABASE_SERVICE_ROLE_KEY");
        }
        String contentType = file.getContentType() != null
                ? file.getContentType()
                : "application/octet-stream";

        String path = profileId + "/" + file.getOriginalFilename();

        try {
            client.post()
                    .uri("/object/" + BUCKET + "/" + path)
                    .contentType(MediaType.parseMediaType(contentType))
                    .header("x-upsert", "true")
                    .body(file.getBytes())
                    .retrieve()
                    .toBodilessEntity();
        } catch (IOException ex) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Failed to read uploaded file");
        } catch (RestClientException ex) {
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Storage upload failed");
        }

        return supabaseUrl + "/storage/v1/object/public/" + BUCKET + "/" + path;
    }
}
