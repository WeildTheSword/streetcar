package com.streetcar.backend.config;

import com.nimbusds.jose.JWSAlgorithm;
import com.nimbusds.jose.JWSHeader;
import com.nimbusds.jose.crypto.MACSigner;
import com.nimbusds.jwt.JWTClaimsSet;
import com.nimbusds.jwt.PlainJWT;
import com.nimbusds.jwt.SignedJWT;
import com.streetcar.backend.TestTokens;
import com.streetcar.backend.model.User;
import com.streetcar.backend.repository.SubmissionRepository;
import com.streetcar.backend.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.HttpHeaders;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

import java.time.Duration;
import java.time.Instant;
import java.util.Date;
import java.util.Map;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Every way a Supabase access token can be right or wrong, through the real JWKS check. */
@SpringBootTest
@AutoConfigureMockMvc
class SupabaseTokenTest {
    private static final UUID SUB = UUID.fromString("6f1d4a0e-58a5-4c55-9d7e-0a1b2c3d4e5f");
    private static final String EMAIL = "casey@tulane.edu";

    @Autowired
    private MockMvc mvc;
    @Autowired
    private UserRepository users;
    @Autowired
    private SubmissionRepository submissions;

    @BeforeEach
    void startWithNoAccounts() {
        submissions.deleteAll();
        users.deleteAll();
    }

    private static JWTClaimsSet.Builder claims() {
        return TestTokens.claims(SUB.toString(), EMAIL);
    }

    private ResultActions courses(String token) throws Exception {
        return mvc.perform(get("/courses").header(HttpHeaders.AUTHORIZATION, "Bearer " + token));
    }

    private void isRefused(String token) throws Exception {
        courses(token).andExpect(status().isUnauthorized()).andExpect(jsonPath("$.message").isNotEmpty());
        assertFalse(users.existsByEmail(EMAIL), "a refused token must not create an account");
    }

    @Test
    void aSupabaseTokenIsAcceptedAndCreatesAStudentOnce() throws Exception {
        // Arrange
        String token = TestTokens.sign(claims().claim("user_metadata", Map.of("full_name", "Casey Landry")).build());

        // Act
        courses(token).andExpect(status().isOk());
        courses(token).andExpect(status().isOk());

        // Assert
        User casey = users.findBySupabaseId(SUB).orElseThrow();
        assertEquals("STUDENT", casey.getRole());
        assertEquals("Casey Landry", casey.getDisplayName());
        assertEquals(1, users.count());
    }

    @Test
    void anExpiredTokenIsRefused() throws Exception {
        isRefused(TestTokens.sign(claims().expirationTime(Date.from(Instant.now().minus(Duration.ofMinutes(5)))).build()));
    }

    @Test
    void aTokenThatNeverExpiresIsRefused() throws Exception {
        isRefused(TestTokens.sign(claims().expirationTime(null).build()));
    }

    @Test
    void aTamperedTokenIsRefused() throws Exception {
        // Arrange: another account's claims under this token's signature
        String[] real = TestTokens.sign(claims().build()).split("\\.");
        String[] other = TestTokens.sign(claims().subject(UUID.randomUUID().toString()).build()).split("\\.");

        // Act + Assert
        isRefused(real[0] + "." + other[1] + "." + real[2]);
    }

    @Test
    void aTokenSignedWithAnotherKeyIsRefused() throws Exception {
        isRefused(TestTokens.sign(claims().build(), TestTokens.newKey()));
    }

    @Test
    void aTokenFromAnotherIssuerIsRefused() throws Exception {
        isRefused(TestTokens.sign(claims().issuer("https://someone-else.supabase.co/auth/v1").build()));
    }

    @Test
    void aTokenForAnotherAudienceIsRefused() throws Exception {
        isRefused(TestTokens.sign(claims().audience("somewhere-else").build()));
    }

    @Test
    void anUnsignedTokenIsRefused() throws Exception {
        isRefused(new PlainJWT(claims().build()).serialize());
    }

    @Test
    void anHs256TokenIsRefused() throws Exception {
        // Arrange: the old sign-in's algorithm and secret
        SignedJWT old = new SignedJWT(new JWSHeader(JWSAlgorithm.HS256), claims().build());
        old.sign(new MACSigner("test-only-secret-at-least-32-bytes-long"));

        // Act + Assert
        isRefused(old.serialize());
    }

    @Test
    void aTokenWithNoEmailIsRefused() throws Exception {
        isRefused(TestTokens.sign(claims().claim("email", null).build()));
    }

    @Test
    void claimingAnotherAccountsEmailDoesNotSignInAsThem() throws Exception {
        // Arrange
        users.save(new User("bill.hudlow@tulane.edu", "not-a-real-hash", "ADVISOR", "Bill Hudlow"));
        String token = TestTokens.sign(claims().claim("email", "bill.hudlow@tulane.edu").build());

        // Act + Assert
        courses(token).andExpect(status().isUnauthorized());
        assertEquals(1, users.count());
    }

    @Test
    void theRoleComesFromTheUsersTableNotTheToken() throws Exception {
        // Arrange: an advisor, whose token's own role claims say otherwise
        users.save(User.fromSupabase(SUB, EMAIL, "ADVISOR", "Casey Landry"));
        String token = TestTokens.sign(claims().claim("user_metadata", Map.of("role", "STUDENT")).build());

        // Act + Assert: past the ADVISOR rule, to a record that does not exist
        mvc.perform(delete("/submissions/999999").header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                .andExpect(status().isNotFound());
    }

    @Test
    void aStudentWhoClaimsToBeAnAdvisorStillCannotDelete() throws Exception {
        // Arrange
        String token = TestTokens.sign(claims().claim("role", "ADVISOR")
                .claim("user_metadata", Map.of("role", "ADVISOR")).build());

        // Act + Assert
        mvc.perform(delete("/submissions/1").header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                .andExpect(status().isForbidden());
    }

    @Test
    void meGivesTheRoleAndProfileTheTokenDoesNotCarry() throws Exception {
        // Arrange
        String token = TestTokens.sign(claims().claim("user_metadata", Map.of("full_name", "Casey Landry")).build());

        // Act + Assert
        mvc.perform(get("/auth/me").header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.role").value("STUDENT"))
                .andExpect(jsonPath("$.profileId").value("morgan-thibodaux"))
                .andExpect(jsonPath("$.displayName").value("Casey Landry"))
                .andExpect(jsonPath("$.initials").value("CL"))
                .andExpect(jsonPath("$.subtitle").isNotEmpty())
                .andExpect(jsonPath("$.onboarded").isBoolean())
                .andExpect(jsonPath("$.token").doesNotExist());
    }

    @Test
    void meNeedsAToken() throws Exception {
        mvc.perform(get("/auth/me")).andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.message").isNotEmpty());
    }
}
