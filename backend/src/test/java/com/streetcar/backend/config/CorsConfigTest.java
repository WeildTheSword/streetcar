package com.streetcar.backend.config;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class CorsConfigTest {

    @Test
    void allowsExactlyTheCommaSeparatedOrigins() {
        // Arrange
        String configured = " https://streetcar.vercel.app , https://preview.vercel.app,";

        // Act
        CorsConfig config = new CorsConfig(configured);

        // Assert: the phone app calls the API natively and sends no Origin, so nothing else is added
        assertThat(config.allowedOrigins())
                .containsExactly("https://streetcar.vercel.app", "https://preview.vercel.app");
    }

    @Test
    void defaultsKeepTheViteDevServers() {
        CorsConfig config = new CorsConfig("http://localhost:5173,http://localhost:5174");

        assertThat(config.allowedOrigins()).startsWith("http://localhost:5173", "http://localhost:5174");
    }
}
