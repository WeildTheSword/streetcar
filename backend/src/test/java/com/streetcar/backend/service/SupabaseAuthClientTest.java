package com.streetcar.backend.service;

import com.streetcar.backend.model.SupabaseSession;
import com.streetcar.backend.model.SupabaseUser;
import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import java.io.IOException;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Deque;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

/** The client against a local server that answers in the shapes Supabase Auth uses. */
@ExtendWith(OutputCaptureExtension.class)
class SupabaseAuthClientTest {
    private static final UUID ID = UUID.fromString("6f1d4a0e-58a5-4c55-9d7e-0a1b2c3d4e5f");
    private static final String USER = "{\"id\":\"" + ID + "\",\"email\":\"alex@tulane.edu\","
            + "\"user_metadata\":{\"full_name\":\"Alex Rivera\"},\"identities\":[{\"provider\":\"email\"}]}";
    private static final String SESSION = "{\"access_token\":\"the-token\",\"token_type\":\"bearer\",\"user\":" + USER + "}";
    private static final JsonMapper JSON = new JsonMapper();

    private record Answer(int status, String body, Duration after) {}

    private record Request(String method, String uri, String apikey, String authorization, JsonNode body) {}

    private final Deque<Answer> answers = new ArrayDeque<>();
    private final List<Request> requests = new ArrayList<>();
    private HttpServer server;
    private SupabaseAuthClient client;

    @BeforeEach
    void startServer() throws IOException {
        server = HttpServer.create(new InetSocketAddress(InetAddress.getLoopbackAddress(), 0), 0);
        server.createContext("/", this::answer);
        server.start();
        client = client("anon-key", "service-key");
    }

    @AfterEach
    void stopServer() {
        server.stop(0);
    }

    private SupabaseAuthClient client(String anonKey, String serviceKey) {
        return new SupabaseAuthClient(url(), anonKey, serviceKey, Duration.ofMillis(500));
    }

    private String url() {
        return "http://localhost:" + server.getAddress().getPort();
    }

    private void answer(HttpExchange exchange) throws IOException {
        byte[] sent = exchange.getRequestBody().readAllBytes();
        requests.add(new Request(exchange.getRequestMethod(), exchange.getRequestURI().toString(),
                exchange.getRequestHeaders().getFirst("apikey"), exchange.getRequestHeaders().getFirst("Authorization"),
                sent.length == 0 ? null : JSON.readTree(sent)));
        Answer answer = answers.remove();
        try {
            Thread.sleep(answer.after().toMillis());
        } catch (InterruptedException stopped) {
            Thread.currentThread().interrupt();
        }
        byte[] body = answer.body().getBytes(StandardCharsets.UTF_8);
        exchange.getResponseHeaders().add("Content-Type", "application/json");
        exchange.sendResponseHeaders(answer.status(), body.length == 0 ? -1 : body.length);
        exchange.getResponseBody().write(body);
        exchange.close();
    }

    private void answers(int status, String body) {
        answers.add(new Answer(status, body, Duration.ZERO));
    }

    private static String error(String code) {
        return "{\"code\":400,\"error_code\":\"" + code + "\",\"msg\":\"Words for people\"}";
    }

    @Test
    void signUpSendsTheAnonKeyAndReturnsTheSession() {
        // Arrange
        answers(200, SESSION);

        // Act
        SupabaseSession session = client.signUp("alex@tulane.edu", "s3cret", "Alex Rivera");

        // Assert
        assertEquals(ID, session.userId());
        assertEquals("the-token", session.accessToken());
        Request sent = requests.get(0);
        assertEquals("POST", sent.method());
        assertEquals("/auth/v1/signup", sent.uri());
        assertEquals("anon-key", sent.apikey());
        assertNull(sent.authorization());
        assertEquals("alex@tulane.edu", sent.body().path("email").asString());
        assertEquals("s3cret", sent.body().path("password").asString());
        assertEquals("Alex Rivera", sent.body().path("data").path("full_name").asString());
    }

    @Test
    void signUpHasNoTokenWhileTheEmailAwaitsConfirmation() {
        // Arrange: with confirmation on, Supabase answers with the bare user
        answers(200, USER);

        // Act
        SupabaseSession session = client.signUp("alex@tulane.edu", "s3cret", "Alex Rivera");

        // Assert
        assertEquals(ID, session.userId());
        assertNull(session.accessToken());
    }

    @Test
    void signUpReportsATakenEmail() {
        // Arrange: every way Supabase says it, the last one with confirmation on
        answers(422, error("user_already_exists"));
        answers(422, error("email_exists"));
        answers(200, USER.replace("[{\"provider\":\"email\"}]", "[]"));

        // Act + Assert
        for (int i = 0; i < 3; i++) {
            assertThrows(ConflictException.class, () -> client.signUp("alex@tulane.edu", "s3cret", "Alex Rivera"));
        }
    }

    @Test
    void signUpReportsDetailsSupabaseWillNotAccept() {
        // Arrange
        answers(422, error("weak_password"));
        answers(400, error("email_address_invalid"));

        // Act + Assert
        for (int i = 0; i < 2; i++) {
            assertThrows(IllegalArgumentException.class, () -> client.signUp("alex", "short", "Alex Rivera"));
        }
    }

    @Test
    void signInReturnsTheSessionAndWhatSupabaseKnowsOfTheUser() {
        // Arrange
        answers(200, SESSION);

        // Act
        SupabaseSession session = client.signIn("alex@tulane.edu", "s3cret").orElseThrow();

        // Assert
        assertEquals(ID, session.userId());
        assertEquals("the-token", session.accessToken());
        assertEquals("alex@tulane.edu", session.claims().get("email"));
        assertEquals("/auth/v1/token?grant_type=password", requests.get(0).uri());
        assertEquals("anon-key", requests.get(0).apikey());
        assertEquals("s3cret", requests.get(0).body().path("password").asString());
    }

    @Test
    void signInIsEmptyForAWrongPassword() {
        // Arrange: the current error, then the one older Supabase versions send
        answers(400, error("invalid_credentials"));
        answers(400, "{\"error\":\"invalid_grant\",\"error_description\":\"Invalid login credentials\"}");

        // Act + Assert
        assertEquals(Optional.empty(), client.signIn("alex@tulane.edu", "wrong"));
        assertEquals(Optional.empty(), client.signIn("alex@tulane.edu", "wrong"));
    }

    @Test
    void signInReportsAnEmailNotYetConfirmed() {
        // Arrange
        answers(400, error("email_not_confirmed"));

        // Act + Assert
        assertThrows(EmailNotConfirmedException.class, () -> client.signIn("alex@tulane.edu", "s3cret"));
    }

    @Test
    void anythingElseSupabaseAnswersMeansItIsUnavailable() {
        // Arrange: a bad key, a rate limit, an outage, a page that is not JSON, no body, a user with no id,
        // and a password sign-in with no token
        answers(401, "{\"message\":\"Invalid API key\"}");
        answers(429, error("over_request_rate_limit"));
        answers(503, "");
        answers(200, "<html>Bad gateway</html>");
        answers(200, "");
        answers(200, "{\"access_token\":\"the-token\",\"user\":{}}");
        answers(200, USER);

        // Act + Assert
        for (int i = 0; i < 7; i++) {
            assertThrows(SupabaseUnavailableException.class, () -> client.signIn("alex@tulane.edu", "s3cret"));
        }
        assertEquals(7, requests.size());
    }

    @Test
    void signUpWithABadKeyMeansSupabaseIsUnavailable() {
        // Arrange
        answers(401, "{\"message\":\"Invalid API key\"}");

        // Act + Assert
        assertThrows(SupabaseUnavailableException.class, () -> client.signUp("a@tulane.edu", "s3cret", "Alex"));
    }

    @Test
    void aSlowAnswerTimesOut() {
        // Arrange
        answers.add(new Answer(200, SESSION, Duration.ofSeconds(2)));

        // Act + Assert
        assertThrows(SupabaseUnavailableException.class, () -> client.signIn("alex@tulane.edu", "s3cret"));
    }

    @Test
    void nothingListeningMeansSupabaseIsUnavailable() {
        // Arrange
        server.stop(0);

        // Act + Assert
        assertThrows(SupabaseUnavailableException.class, () -> client.signIn("alex@tulane.edu", "s3cret"));
    }

    @Test
    void withNoAnonKeyNothingIsSent() {
        // Arrange
        SupabaseAuthClient unset = client(" ", "service-key");

        // Act + Assert
        assertThrows(SupabaseUnavailableException.class, () -> unset.signIn("alex@tulane.edu", "s3cret"));
        assertThrows(SupabaseUnavailableException.class, () -> unset.signUp("alex@tulane.edu", "s3cret", "Alex"));
        assertTrue(requests.isEmpty());
    }

    @Test
    void creatingAUserSendsThePasswordAndTheRowIdWithTheServiceRoleKey() {
        // Arrange
        answers(200, USER);

        // Act
        UUID created = client.createUser("alex@tulane.edu", "streetcar", 42);

        // Assert
        assertEquals(ID, created);
        Request sent = requests.get(0);
        assertEquals("POST", sent.method());
        assertEquals("/auth/v1/admin/users", sent.uri());
        assertEquals("service-key", sent.apikey());
        assertEquals("Bearer service-key", sent.authorization());
        assertEquals("alex@tulane.edu", sent.body().path("email").asString());
        assertEquals("streetcar", sent.body().path("password").asString());
        assertTrue(sent.body().path("email_confirm").asBoolean());
        assertEquals(42, sent.body().path("app_metadata").path("streetcar_user_id").asLong());
        assertFalse(sent.body().has("password_hash"));
    }

    @Test
    void creatingAUserWhoExistsIsAConflict() {
        // Arrange
        answers(422, error("email_exists"));

        // Act + Assert
        assertThrows(ConflictException.class, () -> client.createUser("alex@tulane.edu", "streetcar", 42));
    }

    @Test
    void creatingAUserSupabaseRejectsIsReported() {
        // Arrange
        answers(400, error("validation_failed"));

        // Act + Assert
        assertThrows(IllegalArgumentException.class, () -> client.createUser("alex", "streetcar", 42));
    }

    @Test
    void updatingAUserSetsTheEmailAndPasswordWithTheServiceRoleKey() {
        // Arrange
        answers(200, USER);

        // Act
        client.updateUser(ID, "alex@tulane.edu", "streetcar", 42);

        // Assert
        Request sent = requests.get(0);
        assertEquals("PUT", sent.method());
        assertEquals("/auth/v1/admin/users/" + ID, sent.uri());
        assertEquals("service-key", sent.apikey());
        assertEquals("Bearer service-key", sent.authorization());
        assertEquals("alex@tulane.edu", sent.body().path("email").asString());
        assertEquals("streetcar", sent.body().path("password").asString());
        assertTrue(sent.body().path("email_confirm").asBoolean());
        assertEquals(42, sent.body().path("app_metadata").path("streetcar_user_id").asLong());
    }

    @Test
    void updatingAUserToATakenEmailIsAConflict() {
        // Arrange
        answers(422, error("email_exists"));

        // Act + Assert
        assertThrows(ConflictException.class, () -> client.updateUser(ID, "alex@tulane.edu", "streetcar", 42));
    }

    @Test
    void listingUsersReadsEveryPage() {
        // Arrange
        answers(200, "{\"users\":[{\"id\":\"" + ID + "\",\"email\":\"Alex@tulane.edu\",\"app_metadata\":{\"streetcar_user_id\":42}}]}");
        answers(200, "{\"users\":[{\"id\":\"" + ID + "\",\"email\":\"sam@tulane.edu\",\"app_metadata\":{}},"
                + "{\"id\":\"" + ID + "\",\"phone\":\"15045550100\"}]}");
        answers(200, "{\"users\":[]}");

        // Act
        List<SupabaseUser> users = client.listUsers();

        // Assert
        assertEquals(List.of(new SupabaseUser(ID, "alex@tulane.edu", 42L), new SupabaseUser(ID, "sam@tulane.edu", null),
                new SupabaseUser(ID, "", null)), users);
        assertEquals("/auth/v1/admin/users?page=2&per_page=200", requests.get(1).uri());
        assertEquals("Bearer service-key", requests.get(1).authorization());
    }

    @Test
    void listingUsersWhenSupabaseIsDownIsReported() {
        // Arrange
        answers(500, "{}");

        // Act + Assert
        assertThrows(SupabaseUnavailableException.class, client::listUsers);
    }

    @Test
    void withNoServiceRoleKeyTheAdminCallsAreOff() {
        // Arrange
        SupabaseAuthClient unset = client("anon-key", " ");

        // Act + Assert
        assertTrue(client.canManageUsers());
        assertFalse(unset.canManageUsers());
        assertThrows(SupabaseUnavailableException.class, () -> unset.createUser("alex@tulane.edu", "streetcar", 42));
        assertThrows(SupabaseUnavailableException.class, () -> unset.updateUser(ID, "alex@tulane.edu", "streetcar", 42));
        assertThrows(SupabaseUnavailableException.class, unset::listUsers);
        assertTrue(requests.isEmpty());
    }

    @Test
    void nothingSecretIsLogged(CapturedOutput output) {
        // Arrange: turned all the way up, and answers of every kind
        ch.qos.logback.classic.Logger spring =
                (ch.qos.logback.classic.Logger) org.slf4j.LoggerFactory.getLogger("org.springframework.web.client");
        ch.qos.logback.classic.Level before = spring.getLevel();
        spring.setLevel(ch.qos.logback.classic.Level.TRACE);
        answers(200, SESSION);
        answers(500, SESSION);
        answers(200, USER);
        answers(200, USER);
        answers(500, USER);

        // Act
        try {
            client.signIn("alex@tulane.edu", "s3cret");
            assertThrows(SupabaseUnavailableException.class, () -> client.signIn("alex@tulane.edu", "s3cret"));
            client.signUp("alex@tulane.edu", "s3cret", "Alex Rivera");
            client.createUser("alex@tulane.edu", "s3cret", 42);
            assertThrows(SupabaseUnavailableException.class, () -> client.updateUser(ID, "alex@tulane.edu", "s3cret", 42));
        } finally {
            spring.setLevel(before);
        }

        // Assert
        assertTrue(output.getAll().contains("500"), "an outage should be logged");
        for (String secret : List.of("s3cret", "the-token", "anon-key", "service-key", "alex@tulane.edu", ID.toString())) {
            assertFalse(output.getAll().contains(secret), secret);
        }
    }

    @Test
    void aSessionDoesNotPrintItsToken() {
        // Arrange
        answers(200, SESSION);

        // Act
        String printed = client.signIn("alex@tulane.edu", "s3cret").orElseThrow().toString();

        // Assert
        assertFalse(printed.contains("the-token"));
    }
}
