package com.sociable.service;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

@Service
public class AuthService {

    private final SupabaseAuthClient authClient;

    public AuthService(SupabaseAuthClient authClient) {
        this.authClient = authClient;
    }

    public void register(String email, String password) {
        try {
            authClient.register(email.strip(), password);
        } catch (SupabaseAuthClient.AuthProviderException exception) {
            int status = exception.getStatusCode();

            if (status == 429) {
                throw new ResponseStatusException(
                        HttpStatus.TOO_MANY_REQUESTS,
                        "Too many attempts. Please try again later."
                );
            }

            if (status == 400 || status == 422) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "Registration could not be completed."
                );
            }

            throw new ResponseStatusException(
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "Authentication is temporarily unavailable."
            );
        }
    }
}