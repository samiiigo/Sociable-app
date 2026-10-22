package com.sociable.controller;

import com.sociable.service.AuthService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.web.bind.annotation.*;
import java.util.UUID;
import java.util.Map;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.security.web.authentication.session.SessionAuthenticationStrategy;
import com.sociable.model.AuthSession;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.security.web.authentication.logout.CookieClearingLogoutHandler;
import org.springframework.web.util.WebUtils;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private static final Logger log = LoggerFactory.getLogger(AuthController.class);

   private final CookieClearingLogoutHandler sessionCookieClearer = new CookieClearingLogoutHandler("JSESSIONID");

    private final AuthService authService;
    private final SecurityContextRepository contextRepository;
    private final SessionAuthenticationStrategy sessionStrategy;

    public AuthController(AuthService authService,SecurityContextRepository contextRepository,SessionAuthenticationStrategy sessionStrategy){
        this.authService = authService;
        this.contextRepository = contextRepository;
        this.sessionStrategy = sessionStrategy;
    }

    @GetMapping("/csrf")
    public Map<String, String> csrf(CsrfToken csrfToken) {
        return Map.of(
                "headerName", csrfToken.getHeaderName(),
                "token", csrfToken.getToken()
        );
    }

    @PostMapping("/register")
    public Map<String, String> register(
            @Valid @RequestBody RegisterRequest request) {
            authService.register(
            request.email(),
            request.password(),
            request.firstName(),
            request.lastName()
    );

        return Map.of(
                "message",
                "Registration submitted. Check your email if confirmation is required."
        );
    }

    @PostMapping("/confirm")
    public Map<String, String> confirmEmail(
            @Valid @RequestBody ConfirmEmailRequest request) {
        authService.confirmEmail(request.tokenHash());

        return Map.of(
            "message",
            "Email verified. Please log in."
        );
}

    @PostMapping("/login")
    public UserResponse login(
        @Valid @RequestBody LoginRequest body,
        HttpServletRequest request,
        HttpServletResponse response) {

    var session = request.getSession(false);

    if (session == null) {
        throw new ResponseStatusException(
                HttpStatus.UNAUTHORIZED,
                "Please obtain a fresh CSRF token and try again."
        );
    }

    try {
        Object mutex = WebUtils.getSessionMutex(session);

        synchronized (mutex) {
            // Check that the session is still valid after waiting.
            session.getCreationTime();

            AuthSession sessionData =
                    authService.login(body.email(), body.password());

            // Check again after the provider request.
            session.getCreationTime();

            var authentication =
                    UsernamePasswordAuthenticationToken.authenticated(
                            sessionData.userId().toString(),
                            null,
                            List.of()
                    );

            sessionStrategy.onAuthentication(
                    authentication, request, response
            );

            session.setAttribute(
                    AuthSession.class.getName(),
                    sessionData
            );

            var context =
                    SecurityContextHolder.createEmptyContext();

            context.setAuthentication(authentication);
            SecurityContextHolder.setContext(context);

            contextRepository.saveContext(
                    context, request, response
            );

            return new UserResponse(
                    sessionData.userId(),
                    sessionData.email()
            );
        }
    } catch (IllegalStateException exception) {
        SecurityContextHolder.clearContext();

        throw new ResponseStatusException(
                HttpStatus.UNAUTHORIZED,
                "Your session ended. Please obtain a fresh CSRF token "
                        + "and try again."
        );
    }
}


    @PostMapping("/logout")
    @ResponseStatus(HttpStatus.NO_CONTENT)
        public void logout(
            HttpServletRequest request,
            HttpServletResponse response) {

        AuthSession sessionData = null;
        var session = request.getSession(false);

        try {
            if (session != null) {
                Object mutex = WebUtils.getSessionMutex(session);

                synchronized (mutex) {
                    Object stored =
                            session.getAttribute(AuthSession.class.getName());

                    var authentication =
                            SecurityContextHolder.getContext()
                                    .getAuthentication();

                    if (stored instanceof AuthSession currentSession) {
                        if (authentication == null
                                || !authentication.isAuthenticated()
                                || !authentication.getName().equals(
                                    currentSession.userId().toString()
                                )) {
                            throw new ResponseStatusException(
                                    HttpStatus.UNAUTHORIZED,
                                    "Please sign in again."
                            );
                     }

                        sessionData = currentSession;
                 }

                session.invalidate();
                }
            }
        } catch (IllegalStateException exception) {
        // Another request or session timeout already invalidated it.
        } finally {
            SecurityContextHolder.clearContext();
            sessionCookieClearer.logout(request, response, null);
        }

        if (sessionData != null && !authService.logout(sessionData)) {
            log.warn(
                    "Local logout completed, but Supabase session revocation "
                            + "was not confirmed."
            );
        }
    }



    @GetMapping("/me")
    public UserResponse me(HttpServletRequest request) {
        var session = request.getSession(false);

        if (session == null) {
            SecurityContextHolder.clearContext();
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "Please sign in again."
            );
        }

        try {
            Object mutex = WebUtils.getSessionMutex(session);

            synchronized (mutex) {
                Object stored =
                    session.getAttribute(AuthSession.class.getName());

                var authentication =
                    SecurityContextHolder.getContext().getAuthentication();

                if (!(stored instanceof AuthSession sessionData)
                        || authentication == null
                        || !authentication.isAuthenticated()
                        || !authentication.getName().equals(
                            sessionData.userId().toString()
                        )) {

                SecurityContextHolder.clearContext();
                    throw new ResponseStatusException(
                        HttpStatus.UNAUTHORIZED,
                        "Please sign in again."
                );
            }

                if (sessionData.isExpired()) {
                    try {
                        sessionData = authService.refresh(sessionData);

                        session.setAttribute(
                            AuthSession.class.getName(),
                            sessionData
                        );
                    } catch (ResponseStatusException exception) {
                        SecurityContextHolder.clearContext();

                    if (exception.getStatusCode().value() == 401) {
                        session.invalidate();
                    }

                    throw exception;
                }
            }

            return new UserResponse(
                    sessionData.userId(),
                    sessionData.email()
            );
        }
    } catch (IllegalStateException exception) {
        SecurityContextHolder.clearContext();
        throw new ResponseStatusException(
                HttpStatus.UNAUTHORIZED,
                "Please sign in again."
        );
    }
}

@PostMapping("/resend-verification")
public Map<String, String> resendVerification(
        @Valid @RequestBody ResendVerificationRequest request) {

    authService.resendVerification(request.email());

    return Map.of(
            "message",
            "If this address belongs to an account awaiting verification, "
                    + "a verification email will be sent."
    );
}

    public record RegisterRequest(
        @NotBlank @Email @Size(max = 254) String email,
        @NotBlank @Size(min = 8, max = 128) String password,
        @NotBlank @Size(max = 100) String firstName,
        @NotBlank @Size(max = 100) String lastName
) {
    @Override
    public String toString() {
        return "RegisterRequest[redacted]";
    }
}

    public record ConfirmEmailRequest(
        @NotBlank @Size(max = 512) String tokenHash
    ) {
         @Override
        public String toString() {
            return "ConfirmEmailRequest[redacted]";
        }
    }
}

    public record LoginRequest(
        @NotBlank @Email @Size(max = 254) String email,
        @NotBlank @Size(max = 128) String password
) {
    @Override
    public String toString() {
        return "LoginRequest[redacted]";
    }
}

    public record LoginRequest(
        @NotBlank @Email @Size(max = 254) String email,
        @NotBlank @Size(max = 128) String password
) {
    @Override
    public String toString() {
        return "LoginRequest[redacted]";
    }
}

public record ResendVerificationRequest(
        @NotBlank @Email @Size(max = 254) String email
) {
    @Override
    public String toString() {
        return "ResendVerificationRequest[redacted]";
    }
}

public record UserResponse(
        UUID userId,
        String email
) {}
}