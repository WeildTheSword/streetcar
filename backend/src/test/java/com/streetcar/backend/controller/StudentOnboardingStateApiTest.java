package com.streetcar.backend.controller;

import com.streetcar.backend.TestTokens;
import com.streetcar.backend.model.User;
import com.streetcar.backend.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.HttpHeaders;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** SCRUM-190: finishing the fingerprint is one student's own, and it is kept in the database. */
@SpringBootTest
@AutoConfigureMockMvc
class StudentOnboardingStateApiTest {
    @Autowired
    private MockMvc mvc;
    @Autowired
    private JdbcTemplate jdbc;
    @Autowired
    private UserRepository users;

    private long alexId;
    private long blairId;

    @BeforeEach
    void startWithTwoNewStudents() {
        jdbc.update("DELETE FROM users");
        alexId = users.save(new User("alex@tulane.edu", null, "STUDENT", "Alex Rivera")).getId();
        blairId = users.save(new User("blair@tulane.edu", null, "STUDENT", "Blair Chen")).getId();
    }

    private String me(long id) throws Exception {
        return mvc.perform(get("/auth/me").header(HttpHeaders.AUTHORIZATION, TestTokens.bearer(id, "STUDENT")))
            .andReturn().getResponse().getContentAsString();
    }

    @Test
    void oneStudentFinishingTheFingerprintLeavesAnotherNewStudentNotOnboarded() throws Exception {
        // Arrange
        mvc.perform(get("/auth/me").header(HttpHeaders.AUTHORIZATION, TestTokens.bearer(blairId, "STUDENT")))
            .andExpect(jsonPath("$.onboarded").value(false));

        // Act
        mvc.perform(post("/students/morgan-thibodaux/fingerprint")
                .header(HttpHeaders.AUTHORIZATION, TestTokens.bearer(alexId, "STUDENT")))
            .andExpect(status().isOk());

        // Assert
        mvc.perform(get("/auth/me").header(HttpHeaders.AUTHORIZATION, TestTokens.bearer(alexId, "STUDENT")))
            .andExpect(jsonPath("$.onboarded").value(true));
        mvc.perform(get("/auth/me").header(HttpHeaders.AUTHORIZATION, TestTokens.bearer(blairId, "STUDENT")))
            .andExpect(jsonPath("$.onboarded").value(false));
    }

    @Test
    void finishingTheFingerprintIsKeptInTheDatabase() throws Exception {
        // Arrange
        mvc.perform(post("/students/morgan-thibodaux/fingerprint")
                .header(HttpHeaders.AUTHORIZATION, TestTokens.bearer(alexId, "STUDENT")))
            .andExpect(status().isOk());

        // Act
        Object alexs = jdbc.queryForObject("SELECT onboarded_at FROM users WHERE id = ?", Object.class, alexId);
        Object blairs = jdbc.queryForObject("SELECT onboarded_at FROM users WHERE id = ?", Object.class, blairId);

        // Assert
        assertNotNull(alexs);
        assertNull(blairs);
    }

    @Test
    void eachStudentsPagesShowTheirOwnNameAndOnboardingState() throws Exception {
        // Arrange
        mvc.perform(post("/students/morgan-thibodaux/fingerprint")
                .header(HttpHeaders.AUTHORIZATION, TestTokens.bearer(alexId, "STUDENT")))
            .andExpect(status().isOk());
        me(blairId);

        // Act + Assert
        mvc.perform(get("/students/morgan-thibodaux").header(HttpHeaders.AUTHORIZATION, TestTokens.bearer(alexId, "STUDENT")))
            .andExpect(jsonPath("$.name").value("Alex Rivera"))
            .andExpect(jsonPath("$.initials").value("AR"))
            .andExpect(jsonPath("$.onboarded").value(true));
        mvc.perform(get("/students/morgan-thibodaux").header(HttpHeaders.AUTHORIZATION, TestTokens.bearer(blairId, "STUDENT")))
            .andExpect(jsonPath("$.name").value("Blair Chen"))
            .andExpect(jsonPath("$.onboarded").value(false));
        assertEquals(2, users.count());
    }

    @Test
    void theSchemaCountsAStudentWithAnswersAndCoursesAsOnboardedAndNoOneElse() throws Exception {
        // Arrange: Alex saved both before the column existed, Blair only the answers
        jdbc.update("INSERT INTO student_onboarding (user_id, major, expected_graduation, updated_at) VALUES (?, 'Finance', '2027', CURRENT_TIMESTAMP)", alexId);
        jdbc.update("INSERT INTO student_onboarding (user_id, major, expected_graduation, updated_at) VALUES (?, 'Finance', '2027', CURRENT_TIMESTAMP)", blairId);
        jdbc.update("INSERT INTO completed_courses (user_id, code, title, term, credits, status) VALUES (?, 'FINE 3010', 'Corporate Finance', 'Fall 2025', 3, 'COMPLETED')", alexId);

        // Act: the schema runs again on every start
        try (var connection = jdbc.getDataSource().getConnection()) {
            org.springframework.jdbc.datasource.init.ScriptUtils.executeSqlScript(connection,
                new org.springframework.core.io.ClassPathResource("schema.sql"));
        }

        // Assert
        mvc.perform(get("/auth/me").header(HttpHeaders.AUTHORIZATION, TestTokens.bearer(alexId, "STUDENT")))
            .andExpect(jsonPath("$.onboarded").value(true));
        mvc.perform(get("/auth/me").header(HttpHeaders.AUTHORIZATION, TestTokens.bearer(blairId, "STUDENT")))
            .andExpect(jsonPath("$.onboarded").value(false));
    }
}
