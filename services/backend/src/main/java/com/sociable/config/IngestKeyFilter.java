package com.sociable.config;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.util.matcher.RequestMatcher;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.List;

/**
 * Lets the scraper's parser create events. A request to {@code POST /api/events} that carries
 * the configured key in {@code X-Ingest-Key} is authenticated as the scraper with ROLE_INGEST.
 * Any other request is left alone, so SecurityConfig turns it away (401 without a login,
 * 403 for a logged-in user). The key is never logged. A blank key disables ingestion.
 */
public class IngestKeyFilter extends OncePerRequestFilter {

    public static final String HEADER = "X-Ingest-Key";
    public static final String ROLE = "INGEST";

    /** The one route the key unlocks. SecurityConfig also uses it to skip CSRF there. */
    public static final RequestMatcher INGEST_ROUTE = request ->
        "POST".equals(request.getMethod())
            && "/api/events".equals(request.getRequestURI().substring(request.getContextPath().length()));
    private static final Logger log = LoggerFactory.getLogger(IngestKeyFilter.class);

    private final byte[] expectedKey;

    public IngestKeyFilter(String configuredKey) {
        String key = configuredKey == null ? "" : configuredKey.trim();
        this.expectedKey = key.getBytes(StandardCharsets.UTF_8);
        if (key.isEmpty()) {
            log.warn("app.ingest-api-key is not set: POST /api/events will reject every request");
        }
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        return !INGEST_ROUTE.matches(request);
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain
    ) throws ServletException, IOException {

        if (keyMatches(request.getHeader(HEADER))) {
            var authentication = UsernamePasswordAuthenticationToken.authenticated(
                    "scraper", null, List.of(new SimpleGrantedAuthority("ROLE_" + ROLE)));
            var context = SecurityContextHolder.createEmptyContext();
            context.setAuthentication(authentication);
            // Only for this request: SecurityConfig saves contexts explicitly, so no session is made.
            SecurityContextHolder.setContext(context);
        }
        filterChain.doFilter(request, response);
    }

    private boolean keyMatches(String provided) {
        if (expectedKey.length == 0 || provided == null || provided.isEmpty()) {
            return false;
        }
        // Constant-time comparison, so response timing does not reveal the key.
        return MessageDigest.isEqual(expectedKey, provided.getBytes(StandardCharsets.UTF_8));
    }
}
