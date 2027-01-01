package com.sociable.service;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.sociable.model.AuthSession;
import java.time.Instant;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.mockito.Mockito.when;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.junit.jupiter.api.Assertions.assertTrue;

class AuthServiceTest {

    @Test
    void register_trimsEmailAndNames_preservesPassword_whenForwardingToProvider() {
        SupabaseAuthClient authClient = mock(SupabaseAuthClient.class);
        AuthService authService = new AuthService(authClient);

        authService.register(
                "  test@example.com  ",
                "  DummyPassword123!  ",
                "  John  ",
                "  Doe  "
        );

        verify(authClient).register(
                "test@example.com",
                "  DummyPassword123!  ",
                "John",
                "Doe"
        );
    }

    @Test
    void register_whenProviderRateLimits_throws429WithGenericMessage() {
        SupabaseAuthClient authClient = mock(SupabaseAuthClient.class);
        AuthService authService = new AuthService(authClient);

        doThrow(new SupabaseAuthClient.AuthProviderException(429))
                .when(authClient)
                .register(
                        "test@example.com",
                        "DummyPassword123!",
                        "John",
                        "Doe"
                );

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> authService.register(
                        "test@example.com",
                        "DummyPassword123!",
                        "John",
                        "Doe"
                )
        );

        assertEquals(HttpStatus.TOO_MANY_REQUESTS, exception.getStatusCode());
        assertEquals(
                "Too many attempts. Please try again later.",
                exception.getReason()
        );
    }
    
    @ParameterizedTest
    @ValueSource(ints = {400, 422})
    void register_whenProviderRejectsInput_throws400WithGenericMessage(
            int providerStatus
    ) {
        SupabaseAuthClient authClient = mock(SupabaseAuthClient.class);
        AuthService authService = new AuthService(authClient);

        doThrow(new SupabaseAuthClient.AuthProviderException(providerStatus))
                .when(authClient)
                .register(
                        "test@example.com",
                        "DummyPassword123!",
                        "John",
                        "Doe"
                );

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> authService.register(
                        "test@example.com",
                        "DummyPassword123!",
                        "John",
                        "Doe"
                )
        );

        assertEquals(HttpStatus.BAD_REQUEST, exception.getStatusCode());
        assertEquals(
                "Registration could not be completed.",
                exception.getReason()
        );
    }

    @ParameterizedTest
    @ValueSource(ints = {401, 403, 500, 502, 503})
    void register_whenProviderFails_throws503WithGenericMessage(
            int providerStatus
    ) {
        SupabaseAuthClient authClient = mock(SupabaseAuthClient.class);
        AuthService authService = new AuthService(authClient);

        doThrow(new SupabaseAuthClient.AuthProviderException(providerStatus))
                .when(authClient)
                .register(
                        "test@example.com",
                        "DummyPassword123!",
                        "John",
                        "Doe"
                );

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> authService.register(
                        "test@example.com",
                        "DummyPassword123!",
                        "John",
                        "Doe"
                )
        );

        assertEquals(
                HttpStatus.SERVICE_UNAVAILABLE,
                exception.getStatusCode()
        );
        assertEquals(
                "Authentication is temporarily unavailable.",
                exception.getReason()
        );
    }

    @Test
    void login_whenProviderRateLimits_throws429WithGenericMessage() {
        SupabaseAuthClient authClient = mock(SupabaseAuthClient.class);
        AuthService authService = new AuthService(authClient);

        doThrow(new SupabaseAuthClient.AuthProviderException(429))
                .when(authClient)
                .login("test@example.com", "DummyPassword123!");

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> authService.login(
                        "test@example.com",
                        "DummyPassword123!"
                )
        );

        assertEquals(
                HttpStatus.TOO_MANY_REQUESTS,
                exception.getStatusCode()
        );
        assertEquals(
                "Too many attempts. Please try again later.",
                exception.getReason()
        );

    }

    @ParameterizedTest
    @ValueSource(ints = {400, 401, 403, 422})
    void login_whenProviderRejectsLogin_throws401WithGenericMessage(
            int providerStatus
    ) {
        SupabaseAuthClient authClient = mock(SupabaseAuthClient.class);
        AuthService authService = new AuthService(authClient);

        doThrow(new SupabaseAuthClient.AuthProviderException(providerStatus))
                .when(authClient)
                .login("test@example.com", "DummyPassword123!");

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> authService.login(
                        "test@example.com",
                        "DummyPassword123!"
                )
        );

        assertEquals(
                HttpStatus.UNAUTHORIZED,
                exception.getStatusCode()
        );
        assertEquals(
                "Login could not be completed.",
                exception.getReason()
        );
    }

    @ParameterizedTest
    @ValueSource(ints = {500, 502, 503})
    void login_whenProviderFails_throws503WithGenericMessage(
            int providerStatus
    ) {
        SupabaseAuthClient authClient = mock(SupabaseAuthClient.class);
        AuthService authService = new AuthService(authClient);

        doThrow(new SupabaseAuthClient.AuthProviderException(providerStatus))
                .when(authClient)
                .login("test@example.com", "DummyPassword123!");

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> authService.login(
                        "test@example.com",
                        "DummyPassword123!"
                )
        );

        assertEquals(
                HttpStatus.SERVICE_UNAVAILABLE,
                exception.getStatusCode()
        );
        assertEquals(
                "Authentication is temporarily unavailable.",
                exception.getReason()
        );
    }

    @Test
    void login_whenProviderSucceeds_returnsSessionAndPreservesCredentials() {
        SupabaseAuthClient authClient = mock(SupabaseAuthClient.class);
        AuthService authService = new AuthService(authClient);

        UUID userId = UUID.fromString(
                "11111111-1111-4111-8111-111111111111"
        );

        ObjectNode response = new ObjectMapper().createObjectNode();
        response.put("access_token", "dummy-access-token");
        response.put("refresh_token", "dummy-refresh-token");
        response.put("expires_in", 3600);
        response.putObject("user")
                .put("id", userId.toString())
                .put("email", "test@example.com");

        when(authClient.login(
                "test@example.com",
                "  DummyPassword123!  "
        )).thenReturn(response);

        Instant beforeLogin = Instant.now();

        AuthSession session = authService.login(
                "  test@example.com  ",
                "  DummyPassword123!  "
        );

        Instant afterLogin = Instant.now();

        verify(authClient).login(
                "test@example.com",
                "  DummyPassword123!  "
        );

        assertEquals(userId, session.userId());
        assertEquals("test@example.com", session.email());
        assertEquals("dummy-access-token", session.accessToken());
        assertEquals("dummy-refresh-token", session.refreshToken());

        assertFalse(
                session.expiresAt().isBefore(beforeLogin.plusSeconds(3600))
        );
        assertFalse(
                session.expiresAt().isAfter(afterLogin.plusSeconds(3600))
        );
    }

    @ParameterizedTest
    @ValueSource(strings = {"access_token", "refresh_token"})
    void login_whenResponseIsMissingToken_throws503WithGenericMessage(
            String missingField
    ) {
        SupabaseAuthClient authClient = mock(SupabaseAuthClient.class);
        AuthService authService = new AuthService(authClient);

        ObjectNode response = new ObjectMapper().createObjectNode();
        response.put("access_token", "dummy-access-token");
        response.put("refresh_token", "dummy-refresh-token");
        response.put("expires_in", 3600);
        response.putObject("user")
                .put("id", "11111111-1111-4111-8111-111111111111")
                .put("email", "test@example.com");

        response.remove(missingField);

        when(authClient.login(
                "test@example.com",
                "DummyPassword123!"
        )).thenReturn(response);

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> authService.login(
                        "test@example.com",
                        "DummyPassword123!"
                )
        );

        assertEquals(
                HttpStatus.SERVICE_UNAVAILABLE,
                exception.getStatusCode()
        );
        assertEquals(
                "Authentication is temporarily unavailable.",
                exception.getReason()
        );
    }

    @ParameterizedTest
    @ValueSource(strings = {"id", "email"})
    void login_whenResponseIsMissingUserField_throws503WithGenericMessage(
            String missingField
    ) {
        SupabaseAuthClient authClient = mock(SupabaseAuthClient.class);
        AuthService authService = new AuthService(authClient);

        ObjectNode response = new ObjectMapper().createObjectNode();
        response.put("access_token", "dummy-access-token");
        response.put("refresh_token", "dummy-refresh-token");
        response.put("expires_in", 3600);

        ObjectNode user = response.putObject("user");
        user.put("id", "11111111-1111-4111-8111-111111111111");
        user.put("email", "test@example.com");
        user.remove(missingField);

        when(authClient.login(
                "test@example.com",
                "DummyPassword123!"
        )).thenReturn(response);

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> authService.login(
                        "test@example.com",
                        "DummyPassword123!"
                )
        );

        assertEquals(
                HttpStatus.SERVICE_UNAVAILABLE,
                exception.getStatusCode()
        );
        assertEquals(
                "Authentication is temporarily unavailable.",
                exception.getReason()
        );
    }

    @Test
    void login_whenUserIdIsInvalid_throws503WithGenericMessage() {
        SupabaseAuthClient authClient = mock(SupabaseAuthClient.class);
        AuthService authService = new AuthService(authClient);

        ObjectNode response = new ObjectMapper().createObjectNode();
        response.put("access_token", "dummy-access-token");
        response.put("refresh_token", "dummy-refresh-token");
        response.put("expires_in", 3600);
        response.putObject("user")
                .put("id", "not-a-uuid")
                .put("email", "test@example.com");

        when(authClient.login(
                "test@example.com",
                "DummyPassword123!"
        )).thenReturn(response);

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> authService.login(
                        "test@example.com",
                        "DummyPassword123!"
                )
        );

        assertEquals(
                HttpStatus.SERVICE_UNAVAILABLE,
                exception.getStatusCode()
        );
        assertEquals(
                "Authentication is temporarily unavailable.",
                exception.getReason()
        );
    }

    @ParameterizedTest
    @ValueSource(longs = {0, -1, -3600})
    void login_whenTokenLifetimeIsNotPositive_throws503WithGenericMessage(
            long expiresIn
    ) {
        SupabaseAuthClient authClient = mock(SupabaseAuthClient.class);
        AuthService authService = new AuthService(authClient);

        ObjectNode response = new ObjectMapper().createObjectNode();
        response.put("access_token", "dummy-access-token");
        response.put("refresh_token", "dummy-refresh-token");
        response.put("expires_in", expiresIn);
        response.putObject("user")
                .put("id", "11111111-1111-4111-8111-111111111111")
                .put("email", "test@example.com");

        when(authClient.login(
                "test@example.com",
                "DummyPassword123!"
        )).thenReturn(response);

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> authService.login(
                        "test@example.com",
                        "DummyPassword123!"
                )
        );

        assertEquals(
                HttpStatus.SERVICE_UNAVAILABLE,
                exception.getStatusCode()
        );
        assertEquals(
                "Authentication is temporarily unavailable.",
                exception.getReason()
        );
    }

    @ParameterizedTest
    @ValueSource(strings = {"\"3600\"", "1.5", "null", "true"})
    void login_whenTokenLifetimeHasInvalidType_throws503WithGenericMessage(
            String expiresInJson
    ) throws Exception {
        SupabaseAuthClient authClient = mock(SupabaseAuthClient.class);
        AuthService authService = new AuthService(authClient);

        ObjectMapper mapper = new ObjectMapper();
        ObjectNode response = mapper.createObjectNode();
        response.put("access_token", "dummy-access-token");
        response.put("refresh_token", "dummy-refresh-token");
        response.set("expires_in", mapper.readTree(expiresInJson));
        response.putObject("user")
                .put("id", "11111111-1111-4111-8111-111111111111")
                .put("email", "test@example.com");

        when(authClient.login(
                "test@example.com",
                "DummyPassword123!"
        )).thenReturn(response);

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> authService.login(
                        "test@example.com",
                        "DummyPassword123!"
                )
        );

        assertEquals(
                HttpStatus.SERVICE_UNAVAILABLE,
                exception.getStatusCode()
        );
        assertEquals(
                "Authentication is temporarily unavailable.",
                exception.getReason()
        );
    }

    @ParameterizedTest
    @ValueSource(strings = {
            "9223372036854775808",
            "9223372036854775807"
    })
    void login_whenTokenLifetimeIsTooLarge_throws503WithGenericMessage(
            String expiresInJson
    ) throws Exception {
        SupabaseAuthClient authClient = mock(SupabaseAuthClient.class);
        AuthService authService = new AuthService(authClient);

        ObjectMapper mapper = new ObjectMapper();
        ObjectNode response = mapper.createObjectNode();
        response.put("access_token", "dummy-access-token");
        response.put("refresh_token", "dummy-refresh-token");
        response.set("expires_in", mapper.readTree(expiresInJson));
        response.putObject("user")
                .put("id", "11111111-1111-4111-8111-111111111111")
                .put("email", "test@example.com");

        when(authClient.login(
                "test@example.com",
                "DummyPassword123!"
        )).thenReturn(response);

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> authService.login(
                        "test@example.com",
                        "DummyPassword123!"
                )
        );

        assertEquals(
                HttpStatus.SERVICE_UNAVAILABLE,
                exception.getStatusCode()
        );
        assertEquals(
                "Authentication is temporarily unavailable.",
                exception.getReason()
        );
    }

    @Test
    void refresh_whenProviderSucceeds_returnsUpdatedSession() {
        SupabaseAuthClient authClient = mock(SupabaseAuthClient.class);
        AuthService authService = new AuthService(authClient);

        UUID userId = UUID.fromString(
                "11111111-1111-4111-8111-111111111111"
        );

        AuthSession currentSession = new AuthSession(
                userId,
                "test@example.com",
                "dummy-old-access-token",
                "dummy-old-refresh-token",
                Instant.EPOCH
        );

        ObjectNode response = new ObjectMapper().createObjectNode();
        response.put("access_token", "dummy-new-access-token");
        response.put("refresh_token", "dummy-new-refresh-token");
        response.put("expires_in", 3600);
        response.putObject("user")
                .put("id", userId.toString())
                .put("email", "test@example.com");

        when(authClient.refresh("dummy-old-refresh-token"))
                .thenReturn(response);

        Instant beforeRefresh = Instant.now();

        AuthSession refreshedSession = authService.refresh(currentSession);

        Instant afterRefresh = Instant.now();

        verify(authClient).refresh("dummy-old-refresh-token");

        assertEquals(userId, refreshedSession.userId());
        assertEquals("test@example.com", refreshedSession.email());
        assertEquals(
                "dummy-new-access-token",
                refreshedSession.accessToken()
        );
        assertEquals(
                "dummy-new-refresh-token",
                refreshedSession.refreshToken()
        );
        assertFalse(
                refreshedSession.expiresAt()
                        .isBefore(beforeRefresh.plusSeconds(3600))
        );
        assertFalse(
                refreshedSession.expiresAt()
                        .isAfter(afterRefresh.plusSeconds(3600))
        );
    }

    @ParameterizedTest
    @ValueSource(ints = {400, 401, 403, 422})
    void refresh_whenProviderRejectsToken_throws401WithGenericMessage(
            int providerStatus
    ) {
        SupabaseAuthClient authClient = mock(SupabaseAuthClient.class);
        AuthService authService = new AuthService(authClient);

        AuthSession currentSession = new AuthSession(
                UUID.fromString("11111111-1111-4111-8111-111111111111"),
                "test@example.com",
                "dummy-old-access-token",
                "dummy-old-refresh-token",
                Instant.EPOCH
        );

        doThrow(new SupabaseAuthClient.AuthProviderException(providerStatus))
                .when(authClient)
                .refresh("dummy-old-refresh-token");

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> authService.refresh(currentSession)
        );

        assertEquals(
                HttpStatus.UNAUTHORIZED,
                exception.getStatusCode()
        );
        assertEquals(
                "Your session has expired. Please log in again.",
                exception.getReason()
        );
    }

    @ParameterizedTest
    @ValueSource(ints = {429, 500, 502, 503})
    void refresh_whenProviderFails_throws503WithGenericMessage(
            int providerStatus
    ) {
        SupabaseAuthClient authClient = mock(SupabaseAuthClient.class);
        AuthService authService = new AuthService(authClient);

        AuthSession currentSession = new AuthSession(
                UUID.fromString("11111111-1111-4111-8111-111111111111"),
                "test@example.com",
                "dummy-old-access-token",
                "dummy-old-refresh-token",
                Instant.EPOCH
        );

        doThrow(new SupabaseAuthClient.AuthProviderException(providerStatus))
                .when(authClient)
                .refresh("dummy-old-refresh-token");

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> authService.refresh(currentSession)
        );

        assertEquals(
                HttpStatus.SERVICE_UNAVAILABLE,
                exception.getStatusCode()
        );
        assertEquals(
                "Authentication is temporarily unavailable.",
                exception.getReason()
        );
    }

    @Test
    void refresh_whenProviderReturnsDifferentUser_throws401() {
        SupabaseAuthClient authClient = mock(SupabaseAuthClient.class);
        AuthService authService = new AuthService(authClient);

        AuthSession currentSession = new AuthSession(
                UUID.fromString("11111111-1111-4111-8111-111111111111"),
                "test@example.com",
                "dummy-old-access-token",
                "dummy-old-refresh-token",
                Instant.EPOCH
        );

        ObjectNode response = new ObjectMapper().createObjectNode();
        response.put("access_token", "dummy-new-access-token");
        response.put("refresh_token", "dummy-new-refresh-token");
        response.put("expires_in", 3600);
        response.putObject("user")
                .put("id", "22222222-2222-4222-8222-222222222222")
                .put("email", "test@example.com");

        when(authClient.refresh("dummy-old-refresh-token"))
                .thenReturn(response);

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> authService.refresh(currentSession)
        );

        assertEquals(
                HttpStatus.UNAUTHORIZED,
                exception.getStatusCode()
        );
        assertEquals(
                "Your session could not be renewed. Please log in again.",
                exception.getReason()
        );
    }

    @Test
    void logout_whenProviderSucceeds_returnsTrueAndForwardsAccessToken() {
        SupabaseAuthClient authClient = mock(SupabaseAuthClient.class);
        AuthService authService = new AuthService(authClient);

        AuthSession currentSession = new AuthSession(
                UUID.fromString("11111111-1111-4111-8111-111111111111"),
                "test@example.com",
                "dummy-access-token",
                "dummy-refresh-token",
                Instant.EPOCH
        );

        boolean result = authService.logout(currentSession);

        assertTrue(result);
        verify(authClient).logout("dummy-access-token");
    }

    @ParameterizedTest
    @ValueSource(ints = {401, 403, 429, 500, 503})
    void logout_whenProviderFails_returnsFalse(int providerStatus) {
        SupabaseAuthClient authClient = mock(SupabaseAuthClient.class);
        AuthService authService = new AuthService(authClient);

        AuthSession currentSession = new AuthSession(
                UUID.fromString("11111111-1111-4111-8111-111111111111"),
                "test@example.com",
                "dummy-access-token",
                "dummy-refresh-token",
                Instant.EPOCH
        );

        doThrow(new SupabaseAuthClient.AuthProviderException(providerStatus))
                .when(authClient)
                .logout("dummy-access-token");

        boolean result = authService.logout(currentSession);

        assertFalse(result);
        verify(authClient).logout("dummy-access-token");
    }

        @ParameterizedTest
    @ValueSource(strings = {
            "access_token", "refresh_token", "id", "email"
    })
    void login_whenRequiredFieldIsBlank_throws503(String field) {
        SupabaseAuthClient authClient = mock(SupabaseAuthClient.class);
        AuthService authService = new AuthService(authClient);

        ObjectNode response = new ObjectMapper().createObjectNode();
        response.put("access_token", "dummy-access-token");
        response.put("refresh_token", "dummy-refresh-token");
        response.put("expires_in", 3600);

        ObjectNode user = response.putObject("user");
        user.put("id", "11111111-1111-4111-8111-111111111111");
        user.put("email", "test@example.com");

        ObjectNode target = field.equals("id") || field.equals("email")
                ? user
                : response;
        target.put(field, " \t ");

        when(authClient.login(
                "test@example.com",
                "DummyPassword123!"
        )).thenReturn(response);

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> authService.login(
                        "test@example.com",
                        "DummyPassword123!"
                )
        );

        assertEquals(
                HttpStatus.SERVICE_UNAVAILABLE,
                exception.getStatusCode()
        );
        assertEquals(
                "Authentication is temporarily unavailable.",
                exception.getReason()
        );
    }

    @ParameterizedTest
    @ValueSource(strings = {
            "access_token", "refresh_token", "id", "email"
    })
    void login_whenRequiredFieldIsNotText_throws503(String field) {
        SupabaseAuthClient authClient = mock(SupabaseAuthClient.class);
        AuthService authService = new AuthService(authClient);

        ObjectNode response = new ObjectMapper().createObjectNode();
        response.put("access_token", "dummy-access-token");
        response.put("refresh_token", "dummy-refresh-token");
        response.put("expires_in", 3600);

        ObjectNode user = response.putObject("user");
        user.put("id", "11111111-1111-4111-8111-111111111111");
        user.put("email", "test@example.com");

        ObjectNode target = field.equals("id") || field.equals("email")
                ? user
                : response;
        target.put(field, 123);

        when(authClient.login(
                "test@example.com",
                "DummyPassword123!"
        )).thenReturn(response);

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> authService.login(
                        "test@example.com",
                        "DummyPassword123!"
                )
        );

        assertEquals(
                HttpStatus.SERVICE_UNAVAILABLE,
                exception.getStatusCode()
        );
        assertEquals(
                "Authentication is temporarily unavailable.",
                exception.getReason()
        );
    }

        @Test
    void login_whenExpirationIsMissing_throws503WithGenericMessage() {
        SupabaseAuthClient authClient = mock(SupabaseAuthClient.class);
        AuthService authService = new AuthService(authClient);

        ObjectNode response = new ObjectMapper().createObjectNode();
        response.put("access_token", "dummy-access-token");
        response.put("refresh_token", "dummy-refresh-token");
        response.putObject("user")
                .put("id", "11111111-1111-4111-8111-111111111111")
                .put("email", "test@example.com");

        when(authClient.login(
                "test@example.com",
                "DummyPassword123!"
        )).thenReturn(response);

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> authService.login(
                        "test@example.com",
                        "DummyPassword123!"
                )
        );

        assertEquals(
                HttpStatus.SERVICE_UNAVAILABLE,
                exception.getStatusCode()
        );
        assertEquals(
                "Authentication is temporarily unavailable.",
                exception.getReason()
        );
    }

    @Test
    void refresh_whenResponseIsMissingRefreshToken_throws503() {
        SupabaseAuthClient authClient = mock(SupabaseAuthClient.class);
        AuthService authService = new AuthService(authClient);

        UUID userId = UUID.fromString(
                "11111111-1111-4111-8111-111111111111"
        );

        AuthSession currentSession = new AuthSession(
                userId,
                "test@example.com",
                "dummy-old-access-token",
                "dummy-old-refresh-token",
                Instant.EPOCH
        );

        ObjectNode response = new ObjectMapper().createObjectNode();
        response.put("access_token", "dummy-new-access-token");
        response.put("expires_in", 3600);
        response.putObject("user")
                .put("id", userId.toString())
                .put("email", "test@example.com");

        when(authClient.refresh("dummy-old-refresh-token"))
                .thenReturn(response);

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> authService.refresh(currentSession)
        );

        assertEquals(
                HttpStatus.SERVICE_UNAVAILABLE,
                exception.getStatusCode()
        );
        assertEquals(
                "Authentication is temporarily unavailable.",
                exception.getReason()
        );
    }

}
