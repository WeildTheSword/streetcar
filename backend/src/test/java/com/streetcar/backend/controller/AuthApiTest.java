package com.streetcar.backend.controller;

import com.jayway.jsonpath.JsonPath;
import com.streetcar.backend.TestTokens;
import com.streetcar.backend.model.Submission;
import com.streetcar.backend.model.SupabaseSession;
import com.streetcar.backend.model.User;
import com.streetcar.backend.repository.SubmissionRepository;
import com.streetcar.backend.repository.UserRepository;
import com.streetcar.backend.service.AuthService;
import com.streetcar.backend.service.ConflictException;
import com.streetcar.backend.service.EmailNotConfirmedException;
import com.streetcar.backend.service.SupabaseAuthClient;
import com.streetcar.backend.service.SupabaseUnavailableException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.HttpHeaders;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Sign-up and sign-in through the real controller, users table and token check. Only Supabase's answers are faked. */
@SpringBootTest
@AutoConfigureMockMvc
class AuthApiTest {
    private static final String ALEX =
            "{\"name\":\"Alex Rivera\",\"email\":\"alex@tulane.edu\",\"password\":\"s3cret\",\"role\":\"STUDENT\"}";
    private static final String ALEX_SIGN_IN = "{\"email\":\"alex@tulane.edu\",\"password\":\"s3cret\"}";

    @Autowired
    private MockMvc mvc;

    @Autowired
    private JdbcTemplate jdbc;

    @Autowired
    private UserRepository users;

    @Autowired
    private AuthService auth;

    @Autowired
    private SubmissionRepository submissions;

    @MockitoBean
    private SupabaseAuthClient supabase;

    // Other test classes share this database and may have deleted every user,
    // so start from no accounts and put the demo ones back.
    @BeforeEach
    void keepOnlyTheDemoAccounts() {
        jdbc.update("DELETE FROM advisor_emails WHERE email <> 'bill.hudlow@tulane.edu'");
        submissions.deleteAll();
        users.deleteAll();
        auth.ensureDemoAccounts();
    }

    private ResultActions postJson(String path, String json) throws Exception {
        return mvc.perform(post(path).contentType(MediaType.APPLICATION_JSON).content(json));
    }

    /** What Supabase answers for this user: a token the app's own JWKS check accepts. */
    private static SupabaseSession session(UUID id, String email) {
        return new SupabaseSession(id, TestTokens.sign(TestTokens.claims(id.toString(), email).build()),
                Map.of("email", email));
    }

    /** Supabase signs this person up, and back in with the same password. */
    private UUID supabaseKnows(String email, String password) {
        UUID id = UUID.randomUUID();
        when(supabase.signUp(any(), any(), any())).thenReturn(session(id, email));
        when(supabase.signIn(email, password)).thenReturn(Optional.of(session(id, email)));
        return id;
    }

    @Test
    void advisorSignUpWithAnUnlistedEmailIsRefusedAndMakesNoAccount() throws Exception {
        // Arrange
        supabaseKnows("dana@tulane.edu", "s3cret");

        // Act
        postJson("/auth/signup", "{\"name\":\"Dana Roy\",\"email\":\"dana@tulane.edu\",\"password\":\"s3cret\",\"role\":\"ADVISOR\"}")
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.message").value(org.hamcrest.Matchers.startsWith("Advisor accounts are only for emails")));

        // Assert
        assertTrue(users.findByEmail("dana@tulane.edu").isEmpty());
        verify(supabase, never()).signUp(any(), any(), any());
    }

    @Test
    void signUpThenLoginReturnsATokenEveryEndpointAccepts() throws Exception {
        // Arrange
        UUID id = supabaseKnows("cher@tulane.edu", "s3cret");
        jdbc.update("INSERT INTO advisor_emails (email) VALUES ('cher@tulane.edu')");
        postJson("/auth/signup", "{\"name\":\"Cher Vail\",\"email\":\"cher@tulane.edu\",\"password\":\"s3cret\",\"role\":\"ADVISOR\"}")
                .andExpect(status().isOk());

        // Act
        String body = postJson("/auth/login", "{\"email\":\"cher@tulane.edu\",\"password\":\"s3cret\"}")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.role").value("ADVISOR"))
                .andReturn().getResponse().getContentAsString();

        // Assert
        mvc.perform(get("/auth/me").header(HttpHeaders.AUTHORIZATION, "Bearer " + JsonPath.read(body, "$.token")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.role").value("ADVISOR"))
                .andExpect(jsonPath("$.displayName").value("Cher Vail"));
        User cher = users.findBySupabaseId(id).orElseThrow();
        assertEquals("cher@tulane.edu", cher.getEmail());
    }

    @Test
    void aWrongPasswordGets401AndNoToken() throws Exception {
        // Arrange
        when(supabase.signIn("alex@tulane.edu", "s3cret")).thenReturn(Optional.empty());

        // Act + Assert
        postJson("/auth/login", ALEX_SIGN_IN)
                .andExpect(status().isUnauthorized())
                .andExpect(content().string(""));
    }

    @Test
    void theDatabaseHoldsNoPasswordForANewSignUp() throws Exception {
        // Arrange
        supabaseKnows("alex@tulane.edu", "s3cret");

        // Act
        postJson("/auth/signup", ALEX).andExpect(status().isOk());

        // Assert
        assertNull(users.findByEmail("alex@tulane.edu").orElseThrow().getPasswordHash());
    }

    @Test
    void aSupabaseUserWithNoRowBecomesAStudentAtSignIn() throws Exception {
        // Arrange
        UUID id = supabaseKnows("alex@tulane.edu", "s3cret");

        // Act
        postJson("/auth/login", ALEX_SIGN_IN)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.role").value("STUDENT"));

        // Assert
        assertTrue(users.findBySupabaseId(id).isPresent());
    }

    @Test
    void aSupabaseUserWithTheAdvisorsEmailDoesNotSignInAsTheAdvisor() throws Exception {
        // Arrange: Bill's row exists, but is not linked to this Supabase user
        supabaseKnows("bill.hudlow@tulane.edu", "s3cret");

        // Act + Assert
        postJson("/auth/login", "{\"email\":\"bill.hudlow@tulane.edu\",\"password\":\"s3cret\"}")
                .andExpect(status().isUnauthorized())
                .andExpect(content().string(""));
        assertNull(users.findByEmail("bill.hudlow@tulane.edu").orElseThrow().getSupabaseId());
    }

    @Test
    void signingUpWithATakenEmailGets409() throws Exception {
        // Arrange
        when(supabase.signUp(any(), any(), any())).thenThrow(new ConflictException("taken"));

        // Act + Assert: one only Supabase knows, then one in the users table
        postJson("/auth/signup", ALEX).andExpect(status().isConflict());
        postJson("/auth/signup", ALEX.replace("alex@", "morgan@")).andExpect(status().isConflict());
    }

    @Test
    void signingUpWithDetailsSupabaseRefusesGets400WithAMessage() throws Exception {
        // Arrange
        when(supabase.signUp(any(), any(), any())).thenThrow(new IllegalArgumentException("Choose a longer password."));

        // Act + Assert
        postJson("/auth/signup", ALEX)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Choose a longer password."));
        assertFalse(users.existsByEmail("alex@tulane.edu"));
    }

    @Test
    void signingUpWithAnEmailToConfirmGets202WithAMessageAndNoToken() throws Exception {
        // Arrange
        when(supabase.signUp(any(), any(), any()))
                .thenReturn(new SupabaseSession(UUID.randomUUID(), null, Map.of("email", "alex@tulane.edu")));

        // Act + Assert
        postJson("/auth/signup", ALEX)
                .andExpect(status().isAccepted())
                .andExpect(jsonPath("$.message").isNotEmpty())
                .andExpect(jsonPath("$.token").doesNotExist());
        assertTrue(users.existsByEmail("alex@tulane.edu"));
    }

    @Test
    void signingInBeforeConfirmingTheEmailGets403WithAMessage() throws Exception {
        // Arrange
        when(supabase.signIn(anyString(), anyString())).thenThrow(new EmailNotConfirmedException());

        // Act + Assert
        postJson("/auth/login", ALEX_SIGN_IN)
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.message").isNotEmpty());
    }

    @Test
    void withSupabaseUnavailableBothGet503WithAMessage() throws Exception {
        // Arrange
        when(supabase.signIn(anyString(), anyString())).thenThrow(new SupabaseUnavailableException());
        when(supabase.signUp(any(), any(), any())).thenThrow(new SupabaseUnavailableException());

        // Act + Assert
        postJson("/auth/login", ALEX_SIGN_IN)
                .andExpect(status().isServiceUnavailable())
                .andExpect(jsonPath("$.message").isNotEmpty());
        postJson("/auth/signup", ALEX)
                .andExpect(status().isServiceUnavailable())
                .andExpect(jsonPath("$.message").isNotEmpty());
    }

    @Test
    void resettingTheDemoKeepsASignUpsAccountAndTheSubmissionsItMade() throws Exception {
        // Arrange: a sign-up that has saved a submission, so the submission points at the account
        supabaseKnows("alex@tulane.edu", "s3cret");
        postJson("/auth/signup", ALEX).andExpect(status().isOk());
        User alex = users.findByEmail("alex@tulane.edu").orElseThrow();
        Submission saved = submissions.save(new Submission(null, new BigDecimal("3.20"), "CMPS 1500", "Computer Science",
                "Software Engineer", null).withIdentity(null, OffsetDateTime.now(), alex));

        // Act
        mvc.perform(post("/auth/reset").header(HttpHeaders.AUTHORIZATION, TestTokens.bearer(alex.getId(), "STUDENT")))
                .andExpect(status().isNoContent());

        // Assert: accounts are real, so the demo reset never deletes them or what they saved
        assertTrue(users.existsByEmail("alex@tulane.edu"));
        assertTrue(submissions.existsById(saved.getId()));
    }
}
