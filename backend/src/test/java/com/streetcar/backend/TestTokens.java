package com.streetcar.backend;

import com.nimbusds.jose.JOSEException;
import com.nimbusds.jose.JWSAlgorithm;
import com.nimbusds.jose.JWSHeader;
import com.nimbusds.jose.crypto.ECDSASigner;
import com.nimbusds.jose.jwk.Curve;
import com.nimbusds.jose.jwk.ECKey;
import com.nimbusds.jose.jwk.JWKSet;
import com.nimbusds.jose.jwk.gen.ECKeyGenerator;
import com.nimbusds.jwt.JWTClaimsSet;
import com.nimbusds.jwt.SignedJWT;
import com.sun.net.httpserver.HttpServer;
import org.springframework.boot.EnvironmentPostProcessor;
import org.springframework.boot.SpringApplication;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.env.ConfigurableEnvironment;
import org.springframework.core.env.MapPropertySource;
import org.springframework.jdbc.core.JdbcTemplate;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.util.Date;
import java.util.Map;
import java.util.UUID;

/**
 * Stands in for Supabase Auth: signs ES256 tokens and publishes the public key
 * on a local JWKS URL, so tests go through the app's real token check without
 * any Supabase credentials. Component-scanned, so every context uses it.
 */
@Configuration
public class TestTokens {
    private static final ECKey KEY = newKey();
    private static final String URL = serveJwks();
    private static JdbcTemplate database;

    TestTokens(JdbcTemplate jdbc) {
        database = jdbc;
    }

    /** Sets supabase.url before auto-configuration reads it, with no keys whatever the shell has (the Anthropic one included). Registered in the test META-INF/spring.factories. */
    static class Url implements EnvironmentPostProcessor {
        @Override
        public void postProcessEnvironment(ConfigurableEnvironment environment, SpringApplication application) {
            environment.getPropertySources().addFirst(new MapPropertySource("test-supabase", Map.of(
                    "supabase.url", URL, "supabase.anon-key", "", "supabase.service-role-key", "",
                    // An ANTHROPIC_API_KEY in the shell must not let a test reach the real API.
                    "anthropic.api-key", "")));
        }
    }

    /** A token for the account with this id, linking the row to a Supabase user first. The role is the row's own. */
    public static String bearer(long id, String role) {
        UUID sub = new UUID(0x4000L, 0x8000000000000000L | id);
        database.update("UPDATE users SET supabase_id = ? WHERE id = ?", sub, id);
        return "Bearer " + sign(claims(sub.toString(), "user" + id + "@example.com").build(), KEY);
    }

    /** What Supabase puts in an access token. Its "role" is Postgres's, never one of ours. */
    public static JWTClaimsSet.Builder claims(String sub, String email) {
        return new JWTClaimsSet.Builder()
                .subject(sub)
                .issuer(URL + "/auth/v1")
                .audience("authenticated")
                .claim("email", email)
                .claim("role", "authenticated")
                .expirationTime(Date.from(Instant.now().plus(Duration.ofHours(1))));
    }

    public static String sign(JWTClaimsSet claims) {
        return sign(claims, KEY);
    }

    public static String sign(JWTClaimsSet claims, ECKey key) {
        try {
            SignedJWT jwt = new SignedJWT(new JWSHeader.Builder(JWSAlgorithm.ES256).keyID(KEY.getKeyID()).build(), claims);
            jwt.sign(new ECDSASigner(key));
            return jwt.serialize();
        } catch (JOSEException failed) {
            throw new IllegalStateException(failed);
        }
    }

    public static ECKey newKey() {
        try {
            return new ECKeyGenerator(Curve.P_256).keyID("test-key").generate();
        } catch (JOSEException failed) {
            throw new IllegalStateException(failed);
        }
    }

    private static String serveJwks() {
        try {
            byte[] keys = new JWKSet(KEY.toPublicJWK()).toString().getBytes(StandardCharsets.UTF_8);
            HttpServer server = HttpServer.create(new InetSocketAddress(InetAddress.getLoopbackAddress(), 0), 0);
            server.createContext("/auth/v1/.well-known/jwks.json", exchange -> {
                exchange.getResponseHeaders().add("Content-Type", "application/json");
                exchange.sendResponseHeaders(200, keys.length);
                exchange.getResponseBody().write(keys);
                exchange.close();
            });
            server.setExecutor(runnable -> {
                Thread thread = new Thread(runnable, "test-jwks");
                thread.setDaemon(true);
                thread.start();
            });
            server.start();
            return "http://localhost:" + server.getAddress().getPort();
        } catch (IOException failed) {
            throw new UncheckedIOException(failed);
        }
    }
}
