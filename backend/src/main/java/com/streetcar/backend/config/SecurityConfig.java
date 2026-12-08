package com.streetcar.backend.config;

import jakarta.servlet.DispatcherType;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.provisioning.InMemoryUserDetailsManager;
import org.springframework.security.oauth2.core.OAuth2TokenValidator;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtClaimNames;
import org.springframework.security.oauth2.jwt.JwtClaimValidator;
import org.springframework.security.oauth2.server.resource.web.BearerTokenResolver;
import org.springframework.security.oauth2.server.resource.web.DefaultBearerTokenResolver;
import org.springframework.security.web.AuthenticationEntryPoint;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.access.AccessDeniedHandler;
import org.springframework.security.web.servlet.util.matcher.PathPatternRequestMatcher;
import org.springframework.security.web.util.matcher.OrRequestMatcher;
import org.springframework.security.web.util.matcher.RequestMatcher;
import java.io.IOException;
import java.time.Instant;
import java.util.Objects;

@Configuration
public class SecurityConfig {
    /** Where a token is asked for, so one that has gone stale must not stop the request. */
    private static final RequestMatcher SIGN_IN = new OrRequestMatcher(
            PathPatternRequestMatcher.withDefaults().matcher("/auth/login"),
            PathPatternRequestMatcher.withDefaults().matcher("/auth/signup"));
    private static final AuthenticationEntryPoint SIGN_IN_FIRST = (request, response, denied) ->
            reject(response, HttpStatus.UNAUTHORIZED, "Please sign in to continue.");
    private static final AccessDeniedHandler NOT_ALLOWED = (request, response, denied) ->
            reject(response, HttpStatus.FORBIDDEN, "You do not have permission to do that.");

    @Bean
    SecurityFilterChain filterChain(HttpSecurity http, SupabaseTokenConverter accounts) throws Exception {
        return http
                // Tokens travel in a header, not a cookie, so there is no session for CSRF to ride on.
                .csrf(AbstractHttpConfigurer::disable)
                .cors(Customizer.withDefaults())
                .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .authorizeHttpRequests(requests -> requests
                        // Lets Spring's own error page render instead of turning a 404 into a 401. An ASYNC
                        // dispatch is the end of a request already let in (a chat stream finishing or timing
                        // out), and the token filter does not run again for it, so checking it would 401 it.
                        .dispatcherTypeMatchers(DispatcherType.ERROR, DispatcherType.ASYNC).permitAll()
                        // Who is signed in, so it needs a token, unlike the sign-in and sign-up under it.
                        .requestMatchers("/auth/me").authenticated()
                        .requestMatchers("/auth/**").permitAll()
                        .requestMatchers(HttpMethod.DELETE, "/submissions/**").hasRole("ADVISOR")
                        .requestMatchers("/advisor/**", "/advisors/**").hasRole("ADVISOR")
                        // Every signed-in role makes a character, so this comes before the student-only rule.
                        .requestMatchers("/me/character").authenticated()
                        // An appointment's huddle is for both its people: the advisor and the student, or the alum
                        // an advisor started one with. The service shows each person only a huddle they are in.
                        .requestMatchers("/me/huddle", "/me/huddle/**").hasAnyRole("STUDENT", "ADVISOR", "ALUMNI")
                        // A resume read from a PDF: the student, an advisor or an alum, narrowed per student by the service.
                        .requestMatchers("/resumes/**").hasAnyRole("STUDENT", "ADVISOR", "ALUMNI")
                        // Live chat is for every role; the service lets each person into their own conversations only.
                        .requestMatchers("/chat/**").hasAnyRole("STUDENT", "ADVISOR", "ALUMNI")
                        // A student's own tabs: advisors and alumni have none.
                        .requestMatchers("/me/**").hasRole("STUDENT")
                        .anyRequest().authenticated())
                .exceptionHandling(errors -> errors
                        .authenticationEntryPoint(SIGN_IN_FIRST)
                        .accessDeniedHandler(NOT_ALLOWED))
                // The one token check, whichever way the user signed in: Supabase's JWKS, set in application.properties.
                .oauth2ResourceServer(tokens -> tokens
                        .bearerTokenResolver(tokenExceptWhenSigningIn())
                        .authenticationEntryPoint(SIGN_IN_FIRST)
                        .accessDeniedHandler(NOT_ALLOWED)
                        .jwt(jwt -> jwt.jwtAuthenticationConverter(accounts)))
                .build();
    }

    private static BearerTokenResolver tokenExceptWhenSigningIn() {
        BearerTokenResolver header = new DefaultBearerTokenResolver();
        return request -> SIGN_IN.matches(request) ? null : header.resolve(request);
    }

    /** Spring checks an expiry only if the token has one; a token without one must not last forever. */
    @Bean
    OAuth2TokenValidator<Jwt> tokensMustExpire() {
        return new JwtClaimValidator<Instant>(JwtClaimNames.EXP, Objects::nonNull);
    }

    /** Accounts come from Supabase tokens, so this only stops Spring generating a default user and password. */
    @Bean
    UserDetailsService noPasswordLogin() {
        return new InMemoryUserDetailsManager();
    }

    // The same {"message": ...} shape as the controllers, which the frontend already displays.
    private static void reject(HttpServletResponse response, HttpStatus status, String message) throws IOException {
        response.setStatus(status.value());
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        response.getWriter().write("{\"message\":\"" + message + "\"}");
    }
}
