package com.streetcar.backend.config;

import java.util.Arrays;
import java.util.LinkedHashSet;
import java.util.Set;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.CorsRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

@Configuration
public class CorsConfig implements WebMvcConfigurer {

    /**
     * Origins the Capacitor mobile app loads from: iOS serves the bundled web
     * build from capacitor://localhost, Android from https://localhost. They are
     * always allowed so the app works against any deployment.
     */
    static final Set<String> NATIVE_APP_ORIGINS =
            Set.of("capacitor://localhost", "https://localhost", "http://localhost");

    private final String[] allowedOrigins;

    // ALLOWED_ORIGINS is comma-separated (see docs/deployment.md). 5173 is Vite's
    // default; 5174 is what it falls back to when another dev server already
    // holds 5173. Both are the default so the local demo keeps talking to this
    // API instead of silently dropping to fixtures.
    public CorsConfig(
            @Value("${ALLOWED_ORIGINS:http://localhost:5173,http://localhost:5174}") String configured) {
        Set<String> origins = new LinkedHashSet<>();
        Arrays.stream(configured.split(","))
                .map(String::trim)
                .filter(origin -> !origin.isEmpty())
                .forEach(origins::add);
        origins.addAll(NATIVE_APP_ORIGINS);
        this.allowedOrigins = origins.toArray(String[]::new);
    }

    String[] allowedOrigins() {
        return allowedOrigins.clone();
    }

    @Override
    public void addCorsMappings(CorsRegistry registry) {
        registry.addMapping("/**")
                .allowedOrigins(allowedOrigins)
                .allowedMethods("GET", "POST", "PUT", "DELETE")
                .allowedHeaders("Authorization", "Content-Type");
    }
}
