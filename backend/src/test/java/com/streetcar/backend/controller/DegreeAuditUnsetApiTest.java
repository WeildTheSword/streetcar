package com.streetcar.backend.controller;

import com.streetcar.backend.TestTokens;
import com.streetcar.backend.model.User;
import com.streetcar.backend.repository.CompletedCourseRepository;
import com.streetcar.backend.repository.UserRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.HttpHeaders;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.web.servlet.MockMvc;

import java.nio.charset.StandardCharsets;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** The real reader with no ANTHROPIC_API_KEY: the app starts, and an audit or transcript upload answers 503. */
@SpringBootTest
@AutoConfigureMockMvc
class DegreeAuditUnsetApiTest {
    @Autowired
    private MockMvc mvc;
    @Autowired
    private UserRepository users;
    @Autowired
    private CompletedCourseRepository completed;

    @Test
    void withoutAKeyAnUploadAnswers503() throws Exception {
        // Arrange
        completed.deleteAll();
        users.deleteAll();
        User student = users.save(new User("alex@tulane.edu", "not-a-real-hash", "STUDENT", "Alex Rivera"));
        String token = TestTokens.bearer(student.getId(), "STUDENT");
        MockMultipartFile file = new MockMultipartFile("file", "audit.pdf", "application/pdf",
                "%PDF-1.7 synthetic test bytes".getBytes(StandardCharsets.US_ASCII));

        // Act and Assert
        mvc.perform(multipart("/me/degree-audit").file(file).param("consent", "true")
                        .header(HttpHeaders.AUTHORIZATION, token))
                .andExpect(status().isServiceUnavailable())
                .andExpect(jsonPath("$.message").value("Reading degree audits is not set up on this server."));
    }

    @Test
    void withoutAKeyATranscriptUploadAnswers503InTranscriptWords() throws Exception {
        // Arrange
        completed.deleteAll();
        users.deleteAll();
        User student = users.save(new User("alex@tulane.edu", "not-a-real-hash", "STUDENT", "Alex Rivera"));
        String token = TestTokens.bearer(student.getId(), "STUDENT");
        MockMultipartFile file = new MockMultipartFile("file", "transcript.pdf", "application/pdf",
                "%PDF-1.7 synthetic test bytes".getBytes(StandardCharsets.US_ASCII));

        // Act and Assert
        mvc.perform(multipart("/me/transcript").file(file).param("consent", "true")
                        .header(HttpHeaders.AUTHORIZATION, token))
                .andExpect(status().isServiceUnavailable())
                .andExpect(jsonPath("$.message").value("Reading transcripts is not set up on this server."));
    }
}
