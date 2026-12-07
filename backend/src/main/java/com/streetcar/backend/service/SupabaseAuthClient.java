package com.streetcar.backend.service;

import com.streetcar.backend.model.SupabaseSession;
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
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

/**
 * The calls this backend makes to Supabase Auth: signing up and in, with the
 * anon key. The key may be unset, and the calls then report Supabase as
 * unavailable. The backend never holds the service role key.
 *
 * <p>Nothing here logs a token, password, key or email, only the path and status.
 */
@Component
public class SupabaseAuthClient {
    private static final Logger log = LoggerFactory.getLogger(SupabaseAuthClient.class);
    private static final Duration TIMEOUT = Duration.ofSeconds(5);
    private static final JsonMapper JSON = new JsonMapper();

    private final RestClient http;
    private final String anonKey;

    @Autowired
    public SupabaseAuthClient(@Value("${supabase.url}") String url,
                              @Value("${supabase.anon-key:}") String anonKey) {
        this(url, anonKey, TIMEOUT);
    }

    SupabaseAuthClient(String url, String anonKey, Duration timeout) {
        JdkClientHttpRequestFactory requests = new JdkClientHttpRequestFactory(HttpClient.newBuilder()
                .version(HttpClient.Version.HTTP_1_1)
                .connectTimeout(timeout)
                .build());
        requests.setReadTimeout(timeout);
        this.http = RestClient.builder().baseUrl(url + "/auth/v1").requestFactory(requests).build();
        this.anonKey = anonKey.trim();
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

    private Answer asAnyone(HttpMethod method, String path, Map<String, Object> body) {
        if (anonKey.isEmpty()) {
            throw new SupabaseUnavailableException();
        }
        Answer answer;
        try {
            RestClient.RequestBodySpec request = http.method(method).uri(path).header("apikey", anonKey);
            if (body != null) {
                // As bytes, because RestClient's debug log prints any other body, password and all.
                request.contentType(MediaType.APPLICATION_JSON).body(JSON.writeValueAsBytes(body));
            }
            answer = request.exchange((sent, response) -> new Answer(response.getStatusCode().value(),
                    JSON.readTree(response.getBody().readAllBytes())));
        } catch (RestClientException | IllegalArgumentException | JacksonException failed) {
            throw unavailable(path, failed.getClass().getSimpleName());
        }
        if (!answer.isOk() && !answer.isRefusal()) {
            throw unavailable(path, answer.status());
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
