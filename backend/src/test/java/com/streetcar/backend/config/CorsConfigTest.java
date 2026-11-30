package com.streetcar.backend.config;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class CorsConfigTest {

    @Test
    void readsCommaSeparatedOriginsAndAlwaysAllowsTheNativeApp() {
        CorsConfig config = new CorsConfig(" https://streetcar.vercel.app , https://preview.vercel.app,");

        assertThat(config.allowedOrigins())
                .contains("https://streetcar.vercel.app", "https://preview.vercel.app")
                .contains("capacitor://localhost", "https://localhost")
                .doesNotContain("", "http://localhost:5173");
    }

    @Test
    void defaultsKeepTheViteDevServers() {
        CorsConfig config = new CorsConfig("http://localhost:5173,http://localhost:5174");

        assertThat(config.allowedOrigins()).startsWith("http://localhost:5173", "http://localhost:5174");
    }
}
