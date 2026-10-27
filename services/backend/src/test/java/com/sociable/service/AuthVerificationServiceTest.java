package com.sociable.service;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class AuthVerificationServiceTest {
    private final SupabaseAuthClient client = mock(SupabaseAuthClient.class);
    private final AuthService service = new AuthService(client);

    @Test
    void resendTrimsEmailAndDoesNotAttemptLogin() {
        service.resendVerification("  person@example.com  ");
        verify(client).resendVerification("person@example.com");
        verifyNoMoreInteractions(client);
    }

    @Test
    void confirmationOnlyVerifiesTheToken() {
        service.confirmEmail("dummy-token-hash");
        verify(client).confirmEmail("dummy-token-hash");
        verifyNoMoreInteractions(client);
    }

    @ParameterizedTest
    @ValueSource(ints = {400, 401, 403, 422})
    void invalidOrExpiredConfirmationIsRejected(int providerStatus) {
        doThrow(new SupabaseAuthClient.AuthProviderException(providerStatus))
                .when(client).confirmEmail("dummy-token-hash");
        var error = assertThrows(ResponseStatusException.class,
                () -> service.confirmEmail("dummy-token-hash"));
        assertEquals(HttpStatus.BAD_REQUEST, error.getStatusCode());
        assertEquals("This verification link is invalid or has expired.", error.getReason());
    }

    @Test
    void confirmationRateLimitRemains429() {
        doThrow(new SupabaseAuthClient.AuthProviderException(429))
                .when(client).confirmEmail("dummy-token-hash");
        var error = assertThrows(ResponseStatusException.class,
                () -> service.confirmEmail("dummy-token-hash"));
        assertEquals(HttpStatus.TOO_MANY_REQUESTS, error.getStatusCode());
        assertEquals("Too many attempts. Please try again later.", error.getReason());
    }

    @Test
    void resendRateLimitRemains429() {
        doThrow(new SupabaseAuthClient.AuthProviderException(429))
                .when(client).resendVerification("person@example.com");
        var error = assertThrows(ResponseStatusException.class,
                () -> service.resendVerification("person@example.com"));
        assertEquals(HttpStatus.TOO_MANY_REQUESTS, error.getStatusCode());
        assertEquals("Too many attempts. Please try again later.", error.getReason());
    }

    @ParameterizedTest
    @ValueSource(ints = {400, 422})
    void resendRejectionDoesNotExposeProviderDetails(int providerStatus) {
        doThrow(new SupabaseAuthClient.AuthProviderException(providerStatus))
                .when(client).resendVerification("person@example.com");
        var error = assertThrows(ResponseStatusException.class,
                () -> service.resendVerification("person@example.com"));
        assertEquals(HttpStatus.BAD_REQUEST, error.getStatusCode());
        assertEquals("The verification email request could not be completed.", error.getReason());
    }

    @ParameterizedTest
    @ValueSource(ints = {500, 502, 503})
    void providerOutagesAreRetryableForBothOperations(int providerStatus) {
        doThrow(new SupabaseAuthClient.AuthProviderException(providerStatus))
                .when(client).confirmEmail("dummy-token-hash");
        doThrow(new SupabaseAuthClient.AuthProviderException(providerStatus))
                .when(client).resendVerification("person@example.com");
        var confirmationError = assertThrows(ResponseStatusException.class,
                () -> service.confirmEmail("dummy-token-hash"));
        var resendError = assertThrows(ResponseStatusException.class,
                () -> service.resendVerification("person@example.com"));
        assertEquals(HttpStatus.SERVICE_UNAVAILABLE, confirmationError.getStatusCode());
        assertEquals(HttpStatus.SERVICE_UNAVAILABLE, resendError.getStatusCode());
    }
}
