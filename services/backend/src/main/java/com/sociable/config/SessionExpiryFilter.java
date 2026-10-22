package com.sociable.config;

import com.sociable.model.AuthSession;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.filter.OncePerRequestFilter;
import com.sociable.service.AuthService;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.util.WebUtils;

import java.io.IOException;

public class SessionExpiryFilter extends OncePerRequestFilter {


    private final AuthService authService;

    public SessionExpiryFilter(AuthService authService) {
        this.authService = authService;
    }


    @Override
    protected void doFilterInternal(
        HttpServletRequest request,
        HttpServletResponse response,
        FilterChain filterChain
    ) throws ServletException, IOException {

    var session = request.getSession(false);

    if (session == null) {
        SecurityContextHolder.clearContext();
        filterChain.doFilter(request, response);
        return;
    }

    boolean logoutRequest =
            "POST".equals(request.getMethod())
                    && "/api/auth/logout".equals(request.getServletPath());

    try {
        Object mutex = WebUtils.getSessionMutex(session);

        synchronized (mutex) {
            Object stored =
                    session.getAttribute(AuthSession.class.getName());

            var authentication =
                    SecurityContextHolder.getContext().getAuthentication();

            if (stored != null || authentication != null) {
                if (!(stored instanceof AuthSession sessionData)) {
                    SecurityContextHolder.clearContext();
                    session.invalidate();
                    response.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
                    return;
                    }

                if (authentication == null
                        || !authentication.isAuthenticated()
                        || !authentication.getName().equals(
                        sessionData.userId().toString()
                    )) {

                SecurityContextHolder.clearContext();
                response.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
                 return;
            }

                if (sessionData.isExpired() && !logoutRequest) {
                    try {
                        AuthSession refreshed =
                                authService.refresh(sessionData);

                        session.setAttribute(
                                AuthSession.class.getName(),
                                refreshed
                        );
                    } catch (ResponseStatusException exception) {
                        SecurityContextHolder.clearContext();

                        if (exception.getStatusCode().value() == 401) {
                            session.invalidate();
                            response.setStatus(
                                    HttpServletResponse.SC_UNAUTHORIZED
                            );
                        } else {
                            response.setStatus(
                                    HttpServletResponse.SC_SERVICE_UNAVAILABLE
                            );
                        }

                        return;
                    }
                }
            }
        }
    } catch (IllegalStateException exception) {
        SecurityContextHolder.clearContext();
        response.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
        return;
    }

    filterChain.doFilter(request, response);
}
}
