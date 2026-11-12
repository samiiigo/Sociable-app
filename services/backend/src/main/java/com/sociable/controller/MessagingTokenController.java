package com.sociable.controller;

import com.sociable.model.AuthSession;
import com.sociable.service.MessagingTokenService;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.util.WebUtils;

import java.security.Principal;

@RestController
public class MessagingTokenController {
    private final MessagingTokenService tokens;

    public MessagingTokenController(MessagingTokenService tokens) { this.tokens = tokens; }

    @PostMapping("/api/auth/messaging-token")
    public ResponseEntity<MessagingTokenService.TokenResponse> token(HttpServletRequest request, Principal principal) {
        var session = request.getSession(false);
        if (session == null || principal == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);
        }
        try {
            synchronized (WebUtils.getSessionMutex(session)) {
                // SessionExpiryFilter refreshes provider credentials before reaching this controller.
                if (!(session.getAttribute(AuthSession.class.getName()) instanceof AuthSession auth)
                        || auth.isExpired() || !auth.userId().toString().equals(principal.getName())) {
                    throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);
                }
                return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(tokens.issue(auth.userId()));
            }
        } catch (IllegalStateException exception) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);
        }
    }
}
