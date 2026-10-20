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

@RestController
@RequestMapping("/api/auth")
public class AuthController {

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

        authService.register(request.email(), request.password());

        return Map.of(
                "message",
                "Registration submitted. Check your email if confirmation is required."
        );
    }

    @PostMapping("/login")
    public UserResponse login(
            @Valid @RequestBody LoginRequest body,
            HttpServletRequest request,
            HttpServletResponse response) {

        AuthSession sessionData =
            authService.login(body.email(), body.password());

        var authentication =
            UsernamePasswordAuthenticationToken.authenticated(
                    sessionData.userId().toString(),
                    null,
                    List.of()
            );

        sessionStrategy.onAuthentication(
            authentication, request, response
        );

        request.getSession().setAttribute(
            AuthSession.class.getName(), sessionData
     );



    var context = SecurityContextHolder.createEmptyContext();
    context.setAuthentication(authentication);
    SecurityContextHolder.setContext(context);

    contextRepository.saveContext(context, request, response);

    return new UserResponse(
            sessionData.userId(),
            sessionData.email()
    );
}

    @GetMapping("/me")
    public UserResponse me(HttpServletRequest request) {
        var session = request.getSession(false);

        Object stored = session == null
                ? null
                : session.getAttribute(AuthSession.class.getName());

        if (!(stored instanceof AuthSession sessionData)
                || sessionData.isExpired()) {

        SecurityContextHolder.clearContext();

        if (session != null) {
            session.invalidate();
        }

        throw new ResponseStatusException(
                HttpStatus.UNAUTHORIZED,
                "Please sign in again."
        );
    }

    return new UserResponse(
            sessionData.userId(),
            sessionData.email()
    );
}

    public record RegisterRequest(
            @NotBlank @Email @Size(max = 254) String email,
            @NotBlank @Size(min = 8, max = 128) String password
    ) {
        @Override
        public String toString() {
            return "RegisterRequest[redacted]";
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

public record UserResponse(
        UUID userId,
        String email
) {}
}