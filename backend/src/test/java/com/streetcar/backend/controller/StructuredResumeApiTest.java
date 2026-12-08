package com.streetcar.backend.controller;

import com.streetcar.backend.TestTokens;
import com.streetcar.backend.model.ChatOpenRequest;
import com.streetcar.backend.model.Conversation;
import com.streetcar.backend.model.ResumeReading;
import com.streetcar.backend.model.User;
import com.streetcar.backend.repository.ChatConversationRepository;
import com.streetcar.backend.repository.ConversationRepository;
import com.streetcar.backend.repository.StudentResumeRepository;
import com.streetcar.backend.repository.UserRepository;
import com.streetcar.backend.service.ChatService;
import com.streetcar.backend.service.ClaudeResumeReaderFixtures;
import com.streetcar.backend.service.DegreeAuditException;
import com.streetcar.backend.service.ResumeReader;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.HttpHeaders;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.nio.charset.StandardCharsets;
import java.time.OffsetDateTime;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** The structured resume endpoints through the real mappings, security and schema.sql, with a stub reader. */
@SpringBootTest
@AutoConfigureMockMvc
class StructuredResumeApiTest {
    private static final byte[] FAKE_PDF = "%PDF-1.7 synthetic test bytes".getBytes(StandardCharsets.US_ASCII);

    @Autowired
    private MockMvc mvc;
    @Autowired
    private UserRepository users;
    @Autowired
    private StudentResumeRepository stored;
    @Autowired
    private ConversationRepository conversations;
    @Autowired
    private ChatConversationRepository chats;
    @Autowired
    private ChatService chat;
    @MockitoBean
    private ResumeReader reader;

    private long alexId;
    private long chrisId;
    private long danaId;
    private long billId;
    private String alex;
    private String chris;
    private String advisor;
    private String friend;
    private String stranger;

    @BeforeEach
    void seed() {
        conversations.deleteAll();
        chats.deleteAll();
        stored.deleteAll();
        users.deleteAll();
        User alexUser = users.save(new User("alex@tulane.edu", "x", "STUDENT", "Alex Rivera"));
        User chrisUser = users.save(new User("chris@tulane.edu", "x", "STUDENT", "Chris Boudreaux"));
        User bill = users.save(new User("bill@tulane.edu", "x", "ADVISOR", "Bill Hudlow"));
        User sarah = users.save(new User("sarah@alumni.tulane.edu", "x", "ALUMNI", "Sarah Kim"));
        User dana = users.save(new User("dana@alumni.tulane.edu", "x", "ALUMNI", "Dana Lee"));
        conversations.save(new Conversation(alexUser, sarah, "reply", "Happy to chat", OffsetDateTime.now(), true));
        alexId = alexUser.getId();
        chrisId = chrisUser.getId();
        danaId = dana.getId();
        billId = bill.getId();
        alex = TestTokens.bearer(alexUser.getId(), "STUDENT");
        chris = TestTokens.bearer(chrisUser.getId(), "STUDENT");
        advisor = TestTokens.bearer(bill.getId(), "ADVISOR");
        friend = TestTokens.bearer(sarah.getId(), "ALUMNI");
        stranger = TestTokens.bearer(dana.getId(), "ALUMNI");
    }

    private static MockMultipartFile pdf(byte[] bytes) {
        return new MockMultipartFile("file", "My Resume.pdf", "application/pdf", bytes);
    }

    private void upload() throws Exception {
        when(reader.read(any())).thenReturn(ClaudeResumeReaderFixtures.READING);
        mvc.perform(multipart("/me/resume/pdf").file(pdf(FAKE_PDF)).param("consent", "true")
                .header(HttpHeaders.AUTHORIZATION, alex)).andExpect(status().isOk());
    }

    @Test
    void anUploadReturnsTheReadingAndSavesIt() throws Exception {
        // Arrange
        when(reader.read(any())).thenReturn(ClaudeResumeReaderFixtures.READING);

        // Act and Assert
        mvc.perform(multipart("/me/resume/pdf").file(pdf(FAKE_PDF)).param("consent", "true")
                        .header(HttpHeaders.AUTHORIZATION, alex))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.header.name").value("Sample Student"))
                .andExpect(jsonPath("$.sections[0].title").value("Experience"))
                .andExpect(jsonPath("$.sections[0].entries[0].bullets[0].lead").value("Built a model"))
                .andExpect(jsonPath("$.fileName").value("My Resume.pdf"));
        mvc.perform(get("/me/resume/structured").header(HttpHeaders.AUTHORIZATION, alex))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.sections[0].entries[0].dates").value("Jun 2026 – Aug 2026"));
    }

    @Test
    void uploadingAgainReplacesTheSavedResume() throws Exception {
        // Arrange
        upload();
        when(reader.read(any())).thenReturn(new ResumeReading(true,
                new com.streetcar.backend.model.ResumeHeader("Newer Name", ""), java.util.List.of()));

        // Act
        mvc.perform(multipart("/me/resume/pdf").file(pdf(FAKE_PDF)).param("consent", "true")
                .header(HttpHeaders.AUTHORIZATION, alex)).andExpect(status().isOk());

        // Assert
        mvc.perform(get("/me/resume/structured").header(HttpHeaders.AUTHORIZATION, alex))
                .andExpect(jsonPath("$.header.name").value("Newer Name"));
    }

    @Test
    void thereIsNothingUntilOneIsUploadedAndDeleteClearsIt() throws Exception {
        // Act and Assert
        mvc.perform(get("/me/resume/structured").header(HttpHeaders.AUTHORIZATION, alex))
                .andExpect(status().isNoContent());
        upload();
        mvc.perform(delete("/me/resume/structured").header(HttpHeaders.AUTHORIZATION, alex))
                .andExpect(status().isNoContent());
        mvc.perform(get("/me/resume/structured").header(HttpHeaders.AUTHORIZATION, alex))
                .andExpect(status().isNoContent());
    }

    @Test
    void anUploadWithoutConsentOrAPdfIsRefusedBeforeAnythingIsRead() throws Exception {
        // Act and Assert
        mvc.perform(multipart("/me/resume/pdf").file(pdf(FAKE_PDF)).header(HttpHeaders.AUTHORIZATION, alex))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value(
                        "Please agree to send your resume to be read before uploading it."));
        mvc.perform(multipart("/me/resume/pdf").file(pdf("<html>x</html>".getBytes(StandardCharsets.UTF_8)))
                        .param("consent", "true").header(HttpHeaders.AUTHORIZATION, alex))
                .andExpect(status().isBadRequest());
        mvc.perform(multipart("/me/resume/pdf").param("consent", "true").header(HttpHeaders.AUTHORIZATION, alex))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Choose a PDF of your resume."));
        verify(reader, never()).read(any());
    }

    @Test
    void readerFailuresKeepTheTranscriptStatuses() throws Exception {
        // Act and Assert
        when(reader.read(any())).thenThrow(DegreeAuditException.notSetUp());
        upload503();
        org.mockito.Mockito.doThrow(DegreeAuditException.unreadable()).when(reader).read(any());
        mvc.perform(multipart("/me/resume/pdf").file(pdf(FAKE_PDF)).param("consent", "true")
                .header(HttpHeaders.AUTHORIZATION, alex)).andExpect(status().isBadGateway());
        org.mockito.Mockito.doReturn(new ResumeReading(false, null, java.util.List.of())).when(reader).read(any());
        mvc.perform(multipart("/me/resume/pdf").file(pdf(FAKE_PDF)).param("consent", "true")
                        .header(HttpHeaders.AUTHORIZATION, alex))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.message").value("That file does not look like a resume."));
    }

    private void upload503() throws Exception {
        mvc.perform(multipart("/me/resume/pdf").file(pdf(FAKE_PDF)).param("consent", "true")
                        .header(HttpHeaders.AUTHORIZATION, alex))
                .andExpect(status().isServiceUnavailable())
                .andExpect(jsonPath("$.message").value("Reading resumes is not set up on this server."));
    }

    @Test
    void onlyAStudentUploadsOrClearsAndSignedOutIsRefused() throws Exception {
        // Act and Assert
        mvc.perform(multipart("/me/resume/pdf").file(pdf(FAKE_PDF)).param("consent", "true"))
                .andExpect(status().isUnauthorized());
        mvc.perform(multipart("/me/resume/pdf").file(pdf(FAKE_PDF)).param("consent", "true")
                .header(HttpHeaders.AUTHORIZATION, advisor)).andExpect(status().isForbidden());
        mvc.perform(delete("/me/resume/structured").header(HttpHeaders.AUTHORIZATION, friend))
                .andExpect(status().isForbidden());
        mvc.perform(get("/resumes/" + alexId)).andExpect(status().isUnauthorized());
    }

    @Test
    void aStudentSeesOnlyTheirOwnResumeThroughTheSharedEndpoint() throws Exception {
        // Arrange
        upload();

        // Act and Assert
        mvc.perform(get("/resumes/" + alexId).header(HttpHeaders.AUTHORIZATION, alex))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.header.name").value("Sample Student"));
        mvc.perform(get("/resumes/" + alexId).header(HttpHeaders.AUTHORIZATION, chris))
                .andExpect(status().isForbidden());
    }

    @Test
    void anAdvisorSeesAnyStudentsResumeAndAnUnknownStudentIs404() throws Exception {
        // Arrange
        upload();

        // Act and Assert
        mvc.perform(get("/resumes/" + alexId).header(HttpHeaders.AUTHORIZATION, advisor))
                .andExpect(status().isOk());
        mvc.perform(get("/resumes/" + chrisId).header(HttpHeaders.AUTHORIZATION, advisor))
                .andExpect(status().isNoContent());
        mvc.perform(get("/resumes/999999").header(HttpHeaders.AUTHORIZATION, advisor))
                .andExpect(status().isNotFound());
    }

    @Test
    void anAlumnusWithAnOlderConversationSeesTheStudentsResume() throws Exception {
        // Arrange
        upload();

        // Act and Assert
        mvc.perform(get("/resumes/" + alexId).header(HttpHeaders.AUTHORIZATION, friend))
                .andExpect(status().isOk());
    }

    @Test
    void anAlumnusWithNoConversationAtAllSeesAnyStudentsResume() throws Exception {
        // Arrange
        upload();

        // Act and Assert
        mvc.perform(get("/resumes/" + alexId).header(HttpHeaders.AUTHORIZATION, stranger))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.header.name").value("Sample Student"));
    }

    @Test
    void anAlumnusGetsNothingForAStudentWhoHasNoResume() throws Exception {
        // Act and Assert
        mvc.perform(get("/resumes/" + chrisId).header(HttpHeaders.AUTHORIZATION, stranger))
                .andExpect(status().isNoContent());
    }

    @Test
    void anAlumnusIsRefusedAnIdThatIsNotAStudent() throws Exception {
        // Act and Assert
        mvc.perform(get("/resumes/" + billId).header(HttpHeaders.AUTHORIZATION, stranger))
                .andExpect(status().isForbidden());
    }

    @Test
    void anAlumnusIsRefusedAnUnknownId() throws Exception {
        // Act and Assert
        mvc.perform(get("/resumes/999999").header(HttpHeaders.AUTHORIZATION, stranger))
                .andExpect(status().isForbidden());
    }

    @Test
    void anAlumnusSeesTheResumeOfAStudentWhoWroteToThemOnlyInChat() throws Exception {
        // Arrange
        upload();
        long id = chat.open(alexId, new ChatOpenRequest(null, danaId, null)).id();
        chat.send(alexId, id, "Could I ask about your team?");

        // Act and Assert
        mvc.perform(get("/resumes/" + alexId).header(HttpHeaders.AUTHORIZATION, stranger))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.header.name").value("Sample Student"));
    }

    @Test
    void anAlumnusWhoOpenedAnEmptyChatSeesTheResume() throws Exception {
        // Arrange
        upload();
        chat.open(danaId, new ChatOpenRequest(null, null, alexId));

        // Act and Assert
        mvc.perform(get("/resumes/" + alexId).header(HttpHeaders.AUTHORIZATION, stranger))
                .andExpect(status().isOk());
    }

    @Test
    void anAlumnusWhoStartedTheChatAndOnlyWroteInItSeesTheResume() throws Exception {
        // Arrange
        upload();
        long id = chat.open(danaId, new ChatOpenRequest(null, null, alexId)).id();
        chat.send(danaId, id, "Hello Alex, send me your resume.");

        // Act and Assert
        mvc.perform(get("/resumes/" + alexId).header(HttpHeaders.AUTHORIZATION, stranger))
                .andExpect(status().isOk());
    }

    @Test
    void theAdvisorsStudentRecordSaysWhetherAResumeIsOnFile() throws Exception {
        // Arrange
        upload();

        // Act and Assert
        mvc.perform(get("/advisor/students/" + alexId).header(HttpHeaders.AUTHORIZATION, advisor))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.hasResume").value(true));
        mvc.perform(get("/advisor/students/" + chrisId).header(HttpHeaders.AUTHORIZATION, advisor))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.hasResume").value(false));
    }

    @Test
    void anAlumnusAccountMarksTheThreadsWhoseStudentHasAResume() throws Exception {
        // Arrange
        upload();

        // Act and Assert
        mvc.perform(get("/account").header(HttpHeaders.AUTHORIZATION, friend))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.conversations[0].withId").value(alexId))
                .andExpect(jsonPath("$.conversations[0].hasResume").value(true));
    }
}
