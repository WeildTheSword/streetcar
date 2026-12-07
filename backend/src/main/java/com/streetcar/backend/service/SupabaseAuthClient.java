package com.streetcar.backend.service;

import com.streetcar.backend.model.SupabaseSession;
import com.streetcar.backend.model.SupabaseUser;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import tools.jackson.core.JacksonException;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import java.net.http.HttpClient;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

/**
 * The calls this backend makes to Supabase Auth. Signing up and in use the anon
 * key; creating, updating and listing users uses the service role key, which
 * can do anything in the project and must never leave the backend. It is only
 * for giving the seeded directory people their sign-ins (SCRUM-181). Either key
 * may be unset: the calls that need it then report Supabase as unavailable.
 *
 * <p>Nothing here logs a token, password, key or email, only the path and status.
 */
@Component
public class SupabaseAuthClient {
    private static final Logger log = LoggerFactory.getLogger(SupabaseAuthClient.class);
    private static final Duration TIMEOUT = Duration.ofSeconds(5);
    private static final int PAGE_SIZE = 200;
    /** Far more than this project will have; it only stops a server that never sends an empty page. */
    private static final int MAX_PAGES = 100;
    private static final JsonMapper JSON = new JsonMapper();

    private final RestClient http;
    private final String anonKey;
    private final String serviceRoleKey;

    @Autowired
    public SupabaseAuthClient(@Value("${supabase.url}") String url,
                              @Value("${supabase.anon-key:}") String anonKey,
                              @Value("${supabase.service-role-key:}") String serviceRoleKey) {
        this(url, anonKey, serviceRoleKey, TIMEOUT);
    }

    SupabaseAuthClient(String url, String anonKey, String serviceRoleKey, Duration timeout) {
        JdkClientHttpRequestFactory requests = new JdkClientHttpRequestFactory(HttpClient.newBuilder()
                .version(HttpClient.Version.HTTP_1_1)
                .connectTimeout(timeout)
                .build());
        requests.setReadTimeout(timeout);
        this.http = RestClient.builder().baseUrl(url + "/auth/v1").requestFactory(requests).build();
        this.anonKey = anonKey.trim();
        this.serviceRoleKey = serviceRoleKey.trim();
    }

    /** Whether the service role key is set, so users can be created, updated and listed. */
    public boolean canManageUsers() {
        return !serviceRoleKey.isEmpty();
    }

    /**
     * Signs a new user up. The session has no token if the email must be confirmed first.
     *
     * @throws ConflictException if the email is taken
     * @throws IllegalArgumentException if Supabase will not accept the email or password
     */
    public SupabaseSession signUp(String email, String password, String name) {
        Answer answer = asAnyone(HttpMethod.POST, "/signup",
                Map.of("email", email, "password", password, "data", Map.of("full_name", name)));
        refuseTakenOrInvalid(answer);
        JsonNode identities = user(answer.body()).path("identities");
        // With confirmation on, Supabase hides that an email is taken behind a made-up user with no identities.
        if (identities.isArray() && identities.isEmpty()) {
            throw taken();
        }
        return session(answer);
    }

    /**
     * Signs in with a password, or returns empty if it is not the right one.
     *
     * @throws EmailNotConfirmedException if it is, but the email is still to be confirmed
     */
    public Optional<SupabaseSession> signIn(String email, String password) {
        Answer answer = asAnyone(HttpMethod.POST, "/token?grant_type=password",
                Map.of("email", email, "password", password));
        if (answer.error().equals("email_not_confirmed")) {
            throw new EmailNotConfirmedException();
        }
        if (answer.isRefusal()) {
            return Optional.empty();
        }
        SupabaseSession session = session(answer);
        if (session.accessToken() == null) {
            throw unavailable("/token", "no token");
        }
        return Optional.of(session);
    }

    /**
     * Creates a user for a users row, already confirmed, who signs in with this password.
     *
     * @throws ConflictException if the email is taken
     * @throws IllegalArgumentException if Supabase will not accept the email or password
     */
    public UUID createUser(String email, String password, long rowId) {
        Answer answer = asAdmin(HttpMethod.POST, "/admin/users", "/admin/users", Map.of(
                "email", email,
                "password", password,
                "email_confirm", true,
                "app_metadata", Map.of("streetcar_user_id", rowId)));
        refuseTakenOrInvalid(answer);
        return session(answer).userId();
    }

    /**
     * Gives an existing user this email and password, confirmed, and marks them as
     * created for this users row.
     *
     * @throws ConflictException if another user has the email
     * @throws IllegalArgumentException if Supabase will not accept the email or password
     */
    public void updateUser(UUID id, String email, String password, long rowId) {
        Answer answer = asAdmin(HttpMethod.PUT, "/admin/users/" + id, "/admin/users/{id}", Map.of(
                "email", email,
                "password", password,
                "email_confirm", true,
                "app_metadata", Map.of("streetcar_user_id", rowId)));
        refuseTakenOrInvalid(answer);
    }

    /** Every user in the project. */
    public List<SupabaseUser> listUsers() {
        List<SupabaseUser> users = new ArrayList<>();
        for (int page = 1; page <= MAX_PAGES; page++) {
            Answer answer = asAdmin(HttpMethod.GET, "/admin/users?page=" + page + "&per_page=" + PAGE_SIZE,
                    "/admin/users", null);
            JsonNode found = answer.body().path("users");
            if (!answer.isOk() || !found.isArray()) {
                throw unavailable("/admin/users", answer.status());
            }
            if (found.isEmpty()) {
                break;
            }
            for (JsonNode user : found) {
                JsonNode row = user.path("app_metadata").path("streetcar_user_id");
                users.add(new SupabaseUser(id(user, "/admin/users"), user.path("email").asString("").toLowerCase(),
                        row.isIntegralNumber() ? row.asLong() : null));
            }
        }
        return users;
    }

    private Answer asAnyone(HttpMethod method, String path, Map<String, Object> body) {
        return send(method, path, path, anonKey, false, body);
    }

    private Answer asAdmin(HttpMethod method, String path, String logged, Map<String, Object> body) {
        return send(method, path, logged, serviceRoleKey, true, body);
    }

    /** The logged path stands in for the real one, which can hold a user's id. */
    private Answer send(HttpMethod method, String path, String logged, String key, boolean admin,
                        Map<String, Object> body) {
        if (key.isEmpty()) {
            throw new SupabaseUnavailableException();
        }
        Answer answer;
        try {
            RestClient.RequestBodySpec request = http.method(method).uri(path).header("apikey", key);
            if (admin) {
                request.headers(headers -> headers.setBearerAuth(key));
            }
            if (body != null) {
                // As bytes, because RestClient's debug log prints any other body, password and all.
                request.contentType(MediaType.APPLICATION_JSON).body(JSON.writeValueAsBytes(body));
            }
            answer = request.exchange((sent, response) -> new Answer(response.getStatusCode().value(),
                    JSON.readTree(response.getBody().readAllBytes())));
        } catch (RestClientException | IllegalArgumentException | JacksonException failed) {
            throw unavailable(logged, failed.getClass().getSimpleName());
        }
        if (!answer.isOk() && !answer.isRefusal()) {
            throw unavailable(logged, answer.status());
        }
        return answer;
    }

    private static void refuseTakenOrInvalid(Answer answer) {
        if (answer.error().equals("user_already_exists") || answer.error().equals("email_exists")) {
            throw taken();
        }
        if (answer.isRefusal()) {
            throw new IllegalArgumentException("That email or password was not accepted. "
                    + "Check the email address and choose a longer password.");
        }
    }

    private static ConflictException taken() {
        return new ConflictException("That email already has an account.");
    }

    private static SupabaseSession session(Answer answer) {
        JsonNode user = user(answer.body());
        Map<String, Object> claims = user.isObject()
                ? JSON.convertValue(user, new TypeReference<Map<String, Object>>() {})
                : Map.of();
        return new SupabaseSession(id(user, "session"), answer.body().path("access_token").asString(null), claims);
    }

    /** A session holds its user; an answer with no session is the user itself. */
    private static JsonNode user(JsonNode body) {
        return body.has("user") ? body.path("user") : body;
    }

    private static UUID id(JsonNode user, String path) {
        try {
            return UUID.fromString(user.path("id").asString(""));
        } catch (IllegalArgumentException notAnId) {
            throw unavailable(path, "no user id");
        }
    }

    private static SupabaseUnavailableException unavailable(String path, Object why) {
        log.warn("Supabase Auth did not answer {} as expected: {}", path, why);
        return new SupabaseUnavailableException();
    }

    private record Answer(int status, JsonNode body) {
        boolean isOk() {
            return status >= 200 && status < 300;
        }

        /** Supabase understood the request and turned it down, as it does a wrong password. */
        boolean isRefusal() {
            return status == 400 || status == 422;
        }

        String error() {
            return body.path("error_code").asString("");
        }
    }
}
