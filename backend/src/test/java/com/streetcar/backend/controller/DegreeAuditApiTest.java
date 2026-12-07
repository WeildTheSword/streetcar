package com.streetcar.backend.controller;

import com.streetcar.backend.TestTokens;
import com.streetcar.backend.model.AuditCourse;
import com.streetcar.backend.model.AuditReading;
import com.streetcar.backend.model.TermTotals;
import com.streetcar.backend.model.TranscriptTerm;
import com.streetcar.backend.model.TransferCredit;
import com.streetcar.backend.model.User;
import com.streetcar.backend.repository.CompletedCourseRepository;
import com.streetcar.backend.repository.UserRepository;
import com.streetcar.backend.service.DegreeAuditException;
import com.streetcar.backend.service.DegreeAuditReader;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.nio.charset.StandardCharsets;
import java.util.List;

import static org.hamcrest.Matchers.hasSize;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** The degree audit endpoints under /me through the real mappings, security and schema.sql, with a stub reader. */
@SpringBootTest
@AutoConfigureMockMvc
class DegreeAuditApiTest {
    /** Clearly fake bytes with the PDF marker, never a real audit. */
    private static final byte[] FAKE_PDF = "%PDF-1.7 synthetic test bytes".getBytes(StandardCharsets.US_ASCII);

    @Autowired
    private MockMvc mvc;
    @Autowired
    private UserRepository users;
    @Autowired
    private CompletedCourseRepository completed;
    @MockitoBean
    private DegreeAuditReader reader;

    private String alex;
    private String chris;
    private String advisor;

    @BeforeEach
    void seed() {
        completed.deleteAll();
        users.deleteAll();
        User alexUser = users.save(new User("alex@tulane.edu", "not-a-real-hash", "STUDENT", "Alex Rivera"));
        User chrisUser = users.save(new User("chris@tulane.edu", "not-a-real-hash", "STUDENT", "Chris Boudreaux"));
        User bill = users.save(new User("bill@tulane.edu", "not-a-real-hash", "ADVISOR", "Bill Hudlow"));
        alex = TestTokens.bearer(alexUser.getId(), "STUDENT");
        chris = TestTokens.bearer(chrisUser.getId(), "STUDENT");
        advisor = TestTokens.bearer(bill.getId(), "ADVISOR");
    }

    private static MockMultipartFile pdf(byte[] bytes) {
        return new MockMultipartFile("file", "audit.pdf", "application/pdf", bytes);
    }

    private static String list(String... courses) {
        return "[" + String.join(",", courses) + "]";
    }

    private static String entry(String code, String term, String status) {
        return "{\"code\":\"" + code + "\",\"title\":\"A course\",\"term\":\"" + term
                + "\",\"grade\":null,\"credits\":3,\"status\":\"" + status + "\"}";
    }

    @Test
    void withoutATokenOrAsAnAdvisorEveryEndpointIsRefused() throws Exception {
        mvc.perform(multipart("/me/degree-audit").file(pdf(FAKE_PDF)).param("consent", "true"))
                .andExpect(status().isUnauthorized());
        mvc.perform(get("/me/completed-courses")).andExpect(status().isUnauthorized());
        mvc.perform(get("/me/completed-courses").header(HttpHeaders.AUTHORIZATION, advisor))
                .andExpect(status().isForbidden());
        mvc.perform(multipart("/me/degree-audit").file(pdf(FAKE_PDF)).param("consent", "true")
                        .header(HttpHeaders.AUTHORIZATION, advisor))
                .andExpect(status().isForbidden());
    }

    @Test
    void anUploadReturnsTheCoursesReadAndSavesNothing() throws Exception {
        // Arrange
        when(reader.read(any())).thenReturn(new AuditReading(true, List.of(
                new AuditCourse("ACCT 2010", "Financial Accounting", "Fall 2024", "A", 3, "COMPLETED"))));

        // Act and Assert
        mvc.perform(multipart("/me/degree-audit").file(pdf(FAKE_PDF)).param("consent", "true")
                        .header(HttpHeaders.AUTHORIZATION, alex))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.courses", hasSize(1)))
                .andExpect(jsonPath("$.courses[0].code").value("ACCT 2010"))
                .andExpect(jsonPath("$.courses[0].grade").value("A"));
        mvc.perform(get("/me/completed-courses").header(HttpHeaders.AUTHORIZATION, alex))
                .andExpect(jsonPath("$", hasSize(0)));
    }

    @Test
    void anUploadWithoutConsentIsRefusedBeforeAnythingIsRead() throws Exception {
        // Act and Assert
        mvc.perform(multipart("/me/degree-audit").file(pdf(FAKE_PDF)).header(HttpHeaders.AUTHORIZATION, alex))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value(
                        "Please agree to send your audit to be read before uploading it."));
        mvc.perform(multipart("/me/degree-audit").file(pdf(FAKE_PDF)).param("consent", "false")
                        .header(HttpHeaders.AUTHORIZATION, alex))
                .andExpect(status().isBadRequest());
        verify(reader, never()).read(any());
    }

    @Test
    void aFileThatIsNotAPdfIsRefusedWhateverItsContentType() throws Exception {
        // Act and Assert
        mvc.perform(multipart("/me/degree-audit")
                        .file(new MockMultipartFile("file", "audit.pdf", "application/pdf",
                                "<html>not a pdf</html>".getBytes(StandardCharsets.UTF_8)))
                        .param("consent", "true").header(HttpHeaders.AUTHORIZATION, alex))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value(
                        "That file is not a PDF. Save your degree audit as a PDF and try again."));
        verify(reader, never()).read(any());
    }

    @Test
    void aMissingFileOrAnEmptyOneIsABadRequest() throws Exception {
        // Act and Assert
        mvc.perform(multipart("/me/degree-audit").param("consent", "true").header(HttpHeaders.AUTHORIZATION, alex))
                .andExpect(status().isBadRequest());
        mvc.perform(multipart("/me/degree-audit").file(pdf(new byte[0])).param("consent", "true")
                        .header(HttpHeaders.AUTHORIZATION, alex))
                .andExpect(status().isBadRequest());
    }

    @Test
    void aFileOverTenMegabytesIsRefusedAsTooLarge() throws Exception {
        // Arrange
        byte[] big = new byte[10 * 1024 * 1024 + 1];
        System.arraycopy(FAKE_PDF, 0, big, 0, FAKE_PDF.length);

        // Act and Assert
        mvc.perform(multipart("/me/degree-audit").file(pdf(big)).param("consent", "true")
                        .header(HttpHeaders.AUTHORIZATION, alex))
                .andExpect(status().isPayloadTooLarge())
                .andExpect(jsonPath("$.message").value("That file is too large. The limit is 10 MB."));
        verify(reader, never()).read(any());
    }

    @Test
    void aDocumentThatIsNotADegreeAuditAnswers422() throws Exception {
        // Arrange
        when(reader.read(any())).thenReturn(new AuditReading(false, List.of()));

        // Act and Assert
        mvc.perform(multipart("/me/degree-audit").file(pdf(FAKE_PDF)).param("consent", "true")
                        .header(HttpHeaders.AUTHORIZATION, alex))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.message").value("That file does not look like a Tulane degree audit."));
    }

    @Test
    void aReaderThatCannotReadTheFileAnswers502() throws Exception {
        // Arrange
        when(reader.read(any())).thenThrow(DegreeAuditException.unreadable());

        // Act and Assert
        mvc.perform(multipart("/me/degree-audit").file(pdf(FAKE_PDF)).param("consent", "true")
                        .header(HttpHeaders.AUTHORIZATION, alex))
                .andExpect(status().isBadGateway())
                .andExpect(jsonPath("$.message").value("We could not read that audit. Please try again in a moment."));
    }

    @Test
    void aTranscriptUploadReturnsTheCoursesReadInTheSameShapeAndSavesNothing() throws Exception {
        // Arrange
        when(reader.read(any())).thenReturn(new AuditReading(true, List.of(
                new AuditCourse("FINE 3010", "Corporate Finance", "2024 Fall", "A", 3, "COMPLETED", 12.0),
                new AuditCourse("CMPS 2200", "Data Structures", "2025 Spring", null, 4, "IN_PROGRESS")),
                List.of(new TranscriptTerm("2024 Fall", true, "", "",
                                List.of(new TransferCredit("Sample College", 6)),
                                new TermTotals(true, 3, 3, 12, 4.0), new TermTotals(true, 9, 9, 33, 3.667)),
                        new TranscriptTerm("2025 Spring", false, "", "", List.of(), TermTotals.NONE,
                                new TermTotals(true, 9, 9, 33, 3.667)))));

        // Act and Assert
        mvc.perform(multipart("/me/transcript").file(pdf(FAKE_PDF)).param("consent", "true")
                        .header(HttpHeaders.AUTHORIZATION, alex))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.courses", hasSize(2)))
                .andExpect(jsonPath("$.courses[0].code").value("FINE 3010"))
                .andExpect(jsonPath("$.courses[0].term").value("2024 Fall"))
                .andExpect(jsonPath("$.courses[0].qualityPoints").value(12.0))
                .andExpect(jsonPath("$.courses[0].grade").value("A"))
                .andExpect(jsonPath("$.courses[0].credits").value(3.0))
                .andExpect(jsonPath("$.courses[0].status").value("COMPLETED"))
                .andExpect(jsonPath("$.courses[1].status").value("IN_PROGRESS"))
                .andExpect(jsonPath("$.terms", hasSize(2)))
                .andExpect(jsonPath("$.terms[0].term").value("2024 Fall"))
                .andExpect(jsonPath("$.terms[0].deansList").value(true))
                .andExpect(jsonPath("$.terms[0].program").doesNotExist())
                .andExpect(jsonPath("$.terms[0].transferCredits[0].institution").value("Sample College"))
                .andExpect(jsonPath("$.terms[0].current.gpa").value(4.0))
                .andExpect(jsonPath("$.terms[1].current").doesNotExist())
                .andExpect(jsonPath("$.terms[1].cumulative.gpa").value(3.667));
        mvc.perform(get("/me/completed-courses").header(HttpHeaders.AUTHORIZATION, alex))
                .andExpect(jsonPath("$", hasSize(0)));
    }

    @Test
    void aTranscriptUploadIsStudentOnlyAndNeedsConsentBeforeAnythingIsRead() throws Exception {
        // Act and Assert
        mvc.perform(multipart("/me/transcript").file(pdf(FAKE_PDF)).param("consent", "true"))
                .andExpect(status().isUnauthorized());
        mvc.perform(multipart("/me/transcript").file(pdf(FAKE_PDF)).param("consent", "true")
                        .header(HttpHeaders.AUTHORIZATION, advisor))
                .andExpect(status().isForbidden());
        mvc.perform(multipart("/me/transcript").file(pdf(FAKE_PDF)).header(HttpHeaders.AUTHORIZATION, alex))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value(
                        "Please agree to send your transcript to be read before uploading it."));
        verify(reader, never()).read(any());
    }

    @Test
    void aTranscriptUploadNamesTheTranscriptWhenTheFileIsMissingOrNotAPdf() throws Exception {
        // Act and Assert
        mvc.perform(multipart("/me/transcript").param("consent", "true").header(HttpHeaders.AUTHORIZATION, alex))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Choose a PDF of your unofficial transcript."));
        mvc.perform(multipart("/me/degree-audit").param("consent", "true").header(HttpHeaders.AUTHORIZATION, alex))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Choose a PDF of your degree audit."));
        mvc.perform(multipart("/me/transcript")
                        .file(new MockMultipartFile("file", "transcript.pdf", "application/pdf",
                                "<html>not a pdf</html>".getBytes(StandardCharsets.UTF_8)))
                        .param("consent", "true").header(HttpHeaders.AUTHORIZATION, alex))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value(
                        "That file is not a PDF. Save your unofficial transcript as a PDF and try again."));
        verify(reader, never()).read(any());
    }

    @Test
    void aTranscriptOverTenMegabytesIsRefusedAsTooLarge() throws Exception {
        // Arrange
        byte[] big = new byte[10 * 1024 * 1024 + 1];
        System.arraycopy(FAKE_PDF, 0, big, 0, FAKE_PDF.length);

        // Act and Assert
        mvc.perform(multipart("/me/transcript").file(pdf(big)).param("consent", "true")
                        .header(HttpHeaders.AUTHORIZATION, alex))
                .andExpect(status().isPayloadTooLarge())
                .andExpect(jsonPath("$.message").value("That file is too large. The limit is 10 MB."));
        verify(reader, never()).read(any());
    }

    @Test
    void aTranscriptThatCannotBeReadAnswers422Or502InTranscriptWords() throws Exception {
        // Arrange
        when(reader.read(any())).thenReturn(new AuditReading(false, List.of()))
                .thenThrow(DegreeAuditException.unreadable());

        // Act and Assert
        mvc.perform(multipart("/me/transcript").file(pdf(FAKE_PDF)).param("consent", "true")
                        .header(HttpHeaders.AUTHORIZATION, alex))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.message").value(
                        "That file does not look like a Tulane unofficial transcript."));
        mvc.perform(multipart("/me/transcript").file(pdf(FAKE_PDF)).param("consent", "true")
                        .header(HttpHeaders.AUTHORIZATION, alex))
                .andExpect(status().isBadGateway())
                .andExpect(jsonPath("$.message").value(
                        "We could not read that transcript. Please try again in a moment."));
    }

    @Test
    void savingReplacesTheListAndEachStudentSeesOnlyTheirOwn() throws Exception {
        // Act
        mvc.perform(put("/me/completed-courses").header(HttpHeaders.AUTHORIZATION, alex)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(list(entry("TEST 1000", "Fall 2024", "COMPLETED"),
                                entry("OLDX 1000", "Fall 2021", "TRANSFER"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(2)))
                .andExpect(jsonPath("$[0].inCatalogue").value(true))
                .andExpect(jsonPath("$[1].inCatalogue").value(false));
        mvc.perform(put("/me/completed-courses").header(HttpHeaders.AUTHORIZATION, alex)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(list(entry("TEST 2000", "Spring 2025", "IN_PROGRESS"))))
                .andExpect(status().isOk());

        // Assert
        mvc.perform(get("/me/completed-courses").header(HttpHeaders.AUTHORIZATION, alex))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].code").value("TEST 2000"))
                .andExpect(jsonPath("$[0].status").value("IN_PROGRESS"))
                .andExpect(jsonPath("$[0].inCatalogue").value(true));
        mvc.perform(get("/me/completed-courses").header(HttpHeaders.AUTHORIZATION, chris))
                .andExpect(jsonPath("$", hasSize(0)));
    }

    @Test
    void savingInProgressCoursesOfTheCatalogueTermPutsThemOnTheScheduleOnceAndKeepsHearts() throws Exception {
        // Arrange
        mvc.perform(post("/me/schedule").header(HttpHeaders.AUTHORIZATION, alex)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"code\":\"EBIO 1015\",\"title\":\"Hearted\",\"crn\":\"99999\"}"))
                .andExpect(status().isCreated());
        String body = list(entry("TEST 3000", "2026 Fall", "IN_PROGRESS"), entry("TEST 1000", "2026 Fall", "IN_PROGRESS"),
                entry("ZZZZ 4000", "Fall 2026", "IN_PROGRESS"), entry("ACCT 2010", "2026 Fall", "COMPLETED"),
                entry("PHIL 1010", "2025 Fall", "IN_PROGRESS"));

        // Act: save twice
        for (int i = 0; i < 2; i++) {
            mvc.perform(put("/me/completed-courses").header(HttpHeaders.AUTHORIZATION, alex)
                            .contentType(MediaType.APPLICATION_JSON).content(body))
                    .andExpect(status().isOk());
        }

        // Assert
        mvc.perform(get("/me/schedule").header(HttpHeaders.AUTHORIZATION, alex))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(4)))
                .andExpect(jsonPath("$[0].crn").value("99999"))
                .andExpect(jsonPath("$[1].code").value("TEST 3000"))
                .andExpect(jsonPath("$[1].crn").value("90003"))
                .andExpect(jsonPath("$[1].meeting").value("TR 11:00 am-12:15 pm"))
                .andExpect(jsonPath("$[2].code").value("TEST 1000"))
                .andExpect(jsonPath("$[2].crn").doesNotExist())
                .andExpect(jsonPath("$[2].meeting").doesNotExist())
                .andExpect(jsonPath("$[3].code").value("ZZZZ 4000"))
                .andExpect(jsonPath("$[3].title").value("A course"));
    }

    @Test
    void aBadEntryRefusesTheWholeListAndKeepsTheSavedOne() throws Exception {
        // Arrange
        mvc.perform(put("/me/completed-courses").header(HttpHeaders.AUTHORIZATION, alex)
                .contentType(MediaType.APPLICATION_JSON).content(list(entry("TEST 1000", "Fall 2024", "COMPLETED"))));

        // Act and Assert
        mvc.perform(put("/me/completed-courses").header(HttpHeaders.AUTHORIZATION, alex)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(list(entry("TEST 2000", "Fall 2024", "COMPLETED"),
                                entry("lower 1000", "Fall 2024", "COMPLETED"))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Course 2: the code must look like ACCT 2010."));
        mvc.perform(put("/me/completed-courses").header(HttpHeaders.AUTHORIZATION, alex)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"not\":\"a list\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("That request could not be read."));
        mvc.perform(get("/me/completed-courses").header(HttpHeaders.AUTHORIZATION, alex))
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].code").value("TEST 1000"));
    }

    @Test
    void anEmptyListClearsWhatWasSaved() throws Exception {
        // Arrange
        mvc.perform(put("/me/completed-courses").header(HttpHeaders.AUTHORIZATION, alex)
                .contentType(MediaType.APPLICATION_JSON).content(list(entry("TEST 1000", "Fall 2024", "COMPLETED"))));

        // Act
        mvc.perform(put("/me/completed-courses").header(HttpHeaders.AUTHORIZATION, alex)
                        .contentType(MediaType.APPLICATION_JSON).content("[]"))
                .andExpect(status().isOk());

        // Assert
        mvc.perform(get("/me/completed-courses").header(HttpHeaders.AUTHORIZATION, alex))
                .andExpect(jsonPath("$", hasSize(0)));
    }
}
