package com.sociable.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import java.util.List;
import org.springframework.security.web.csrf.CsrfTokenRepository;
import org.springframework.security.web.csrf.HttpSessionCsrfTokenRepository;
import org.springframework.security.web.authentication.session.SessionAuthenticationStrategy;
import org.springframework.security.web.authentication.session.ChangeSessionIdAuthenticationStrategy;
import org.springframework.security.web.authentication.session.CompositeSessionAuthenticationStrategy;
import org.springframework.security.web.csrf.CsrfAuthenticationStrategy;
import org.springframework.security.web.csrf.CsrfFilter;
import jakarta.servlet.DispatcherType;
import org.springframework.boot.web.servlet.ServletListenerRegistrationBean;
import org.springframework.web.util.HttpSessionMutexListener;
import com.sociable.service.AuthService;
import org.springframework.security.web.access.intercept.AuthorizationFilter;

@Configuration
public class SecurityConfig {

    
    @Bean
    public ServletListenerRegistrationBean<HttpSessionMutexListener>
        sessionMutexListener() {

        return new ServletListenerRegistrationBean<>(
            new HttpSessionMutexListener()
    );
}

    @Bean
    public SecurityContextRepository securityContextRepository() {
            return new HttpSessionSecurityContextRepository();
    }

    @Bean
    public CsrfTokenRepository csrfTokenRepository() {
            return new HttpSessionCsrfTokenRepository();
    }

    @Bean
    public SessionAuthenticationStrategy sessionAuthenticationStrategy(
            CsrfTokenRepository csrfTokenRepository) {

        return new CompositeSessionAuthenticationStrategy(
                List.of(
                    new ChangeSessionIdAuthenticationStrategy(),
                    new CsrfAuthenticationStrategy(csrfTokenRepository)
                )
        );  
    }
    
    @Bean
    public SecurityFilterChain securityFilterChain(
            HttpSecurity http,
            CorsConfigurationSource corsConfigurationSource, 
            SecurityContextRepository contextRepository,
            CsrfTokenRepository csrfTokenRepository,
            AuthService authService,
            @Value("${app.ingest-api-key:}") String ingestApiKey) throws Exception {

        http
            .cors(cors ->
                cors.configurationSource(corsConfigurationSource)
            )
            .csrf(csrf -> csrf
            .csrfTokenRepository(csrfTokenRepository)
            // The scraper authenticates with a header key, not a session cookie, so CSRF does not apply.
            .ignoringRequestMatchers(IngestKeyFilter.INGEST_ROUTE)
            )
            .securityContext(context -> context
            .securityContextRepository(contextRepository)
            .requireExplicitSave(true)
            )
            .addFilterAfter(
            new SessionExpiryFilter(authService), CsrfFilter.class)
            // After SessionExpiryFilter, which clears the context for requests without a session.
            .addFilterBefore(
            new IngestKeyFilter(ingestApiKey), AuthorizationFilter.class)
            .formLogin(AbstractHttpConfigurer::disable)
            .httpBasic(AbstractHttpConfigurer::disable)
            .logout(AbstractHttpConfigurer::disable)
            .requestCache(AbstractHttpConfigurer::disable)
            .sessionManagement(session ->
                session.sessionCreationPolicy(
                    SessionCreationPolicy.IF_REQUIRED
                )
            )
            .authorizeHttpRequests(auth -> {
                if (websocketEnabled) {
                    auth.requestMatchers(HttpMethod.GET, "/ws").permitAll();
                }

                auth.dispatcherTypeMatchers(DispatcherType.ERROR).permitAll()

                .requestMatchers(
                    HttpMethod.GET,
                    "/api/auth/csrf",
                    "/api/events",
                    "/api/events/*"
                ).permitAll()

                .requestMatchers(
                    HttpMethod.POST,
                    "/api/auth/register",
                    "/api/auth/login",
                    "/api/auth/confirm",
                    "/api/auth/resend-verification"
                ).permitAll()

                // Only the scraper (X-Ingest-Key) may create events.
                .requestMatchers(HttpMethod.POST, "/api/events").hasRole(IngestKeyFilter.ROLE)

                .requestMatchers(
                    HttpMethod.GET,
                    "/api/auth/me"
                ).authenticated()

                .requestMatchers(
                    HttpMethod.GET,
                    "/api/events/*/rsvp",
                    "/api/events/*/rsvps"
                ).authenticated()

                .requestMatchers(HttpMethod.POST, "/api/events/*/rsvp").authenticated()
                .requestMatchers(HttpMethod.DELETE, "/api/events/*/rsvp").authenticated()
                .requestMatchers(HttpMethod.GET, "/api/events/*/groups").authenticated()
                .requestMatchers(HttpMethod.POST, "/api/events/*/groups").authenticated()
                .requestMatchers(HttpMethod.POST, "/api/groups/*/join").authenticated()
                .requestMatchers(HttpMethod.GET, "/api/groups").authenticated()
                .requestMatchers(HttpMethod.GET, "/api/groups/*/members").authenticated()
                .requestMatchers(HttpMethod.GET, "/api/rsvps").authenticated()
                .requestMatchers(HttpMethod.POST, "/api/groups/*/leave").authenticated()
                .requestMatchers(HttpMethod.DELETE, "/api/groups/*").authenticated()

                .requestMatchers(
                    HttpMethod.POST,
                    "/api/auth/logout"
                ).authenticated()

                .requestMatchers(
                    HttpMethod.GET,
                    "/api/profiles/*"
                ).authenticated()

                .requestMatchers(
                    HttpMethod.PATCH,
                    "/api/profiles/*"
                ).authenticated()

                .requestMatchers(
                    HttpMethod.GET,
                    "/api/profiles",
                    "/api/profiles/*"
                ).authenticated()

                .requestMatchers(
                    HttpMethod.PATCH,
                    "/api/profiles/*"
                ).authenticated()

                .requestMatchers(
                    HttpMethod.POST,
                    "/api/profiles/*/avatar"
                ).authenticated()

                .anyRequest().denyAll();
            })
            .exceptionHandling(errors -> errors
                .authenticationEntryPoint((request, response, exception) ->
                    response.setStatus(401)
                )
                .accessDeniedHandler((request, response, exception) ->
                    response.setStatus(403)
                )
            );

        return http.build();
    }

    @Bean
    public CorsConfigurationSource corsConfigurationSource(
            @Value("${app.frontend-origin:http://localhost:3000}")
            String frontendOrigin) {

        CorsConfiguration configuration = new CorsConfiguration();
        configuration.setAllowedOrigins(List.of(frontendOrigin));
        configuration.setAllowedMethods(
            List.of("GET", "POST", "PATCH", "DELETE", "OPTIONS")
        );
        configuration.setAllowedHeaders(
            List.of("Content-Type", "X-CSRF-TOKEN")
        );
        configuration.setAllowCredentials(true);

        UrlBasedCorsConfigurationSource source =
            new UrlBasedCorsConfigurationSource();

        source.registerCorsConfiguration("/api/**", configuration);
        return source;
    }
}
