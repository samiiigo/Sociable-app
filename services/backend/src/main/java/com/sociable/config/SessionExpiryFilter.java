package com.sociable.config;

import com.sociable.model.AuthSession;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;

public class SessionExpiryFilter extends OncePerRequestFilter {

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain
    ) throws ServletException, IOException {

        var session = request.getSession(false);
        var authentication =
                SecurityContextHolder.getContext().getAuthentication();

        Object stored = session == null
                ? null
                : session.getAttribute(AuthSession.class.getName());

        boolean valid = stored instanceof AuthSession sessionData
                && !sessionData.isExpired()
                && authentication != null
                && authentication.isAuthenticated()
                && authentication.getName().equals(
                        sessionData.userId().toString()
                );

        if (!valid && (stored != null || authentication != null)) {
            SecurityContextHolder.clearContext();

            if (session != null) {
                session.invalidate();
            }
        }

        filterChain.doFilter(request, response);
    }
}
