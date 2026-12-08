package com.streetcar.backend.controller;

import com.jayway.jsonpath.JsonPath;
import com.streetcar.backend.TestTokens;
import com.streetcar.backend.model.AlumniProfile;
import com.streetcar.backend.model.Conversation;
import com.streetcar.backend.model.User;
import com.streetcar.backend.repository.AlumniProfileRepository;
import com.streetcar.backend.repository.AppointmentRepository;
import com.streetcar.backend.repository.ConversationRepository;
import com.streetcar.backend.repository.StudentProfileRepository;
import com.streetcar.backend.repository.SubmissionRepository;
import com.streetcar.backend.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

import java.time.OffsetDateTime;

import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.not;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.notNullValue;
import static org.hamcrest.Matchers.nullValue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** The appointments board and alumni database, through the real mappings and schema.sql. */
@SpringBootTest
class AdvisorWorkspaceApiTest {
    @Autowired
    private WebApplicationContext context;
    @Autowired
    private UserRepository users;
    @Autowired
    private SubmissionRepository submissions;
    @Autowired
    private StudentProfileRepository studentProfiles;
    @Autowired
    private AlumniProfileRepository alumniProfiles;
    @Autowired
    private AppointmentRepository appointments;
    @Autowired
    private ConversationRepository conversations;

    private MockMvc mvc;
    private long chrisId;
    private long advisorId;
    private String advisor;
    private String otherAdvisor;
    private String student;
    private long sarahId;
    private String alum;

    @BeforeEach
    void seedAnAdvisorAStudentAndAnAlum() {
        conversations.deleteAll();
        appointments.deleteAll();
        alumniProfiles.deleteAll();
        studentProfiles.deleteAll();
        submissions.deleteAll();
        users.deleteAll();
        User chris = users.save(new User("chris@tulane.edu", "not-a-real-hash", "STUDENT", "Chris Boudreaux"));
        chrisId = chris.getId();
        student = TestTokens.bearer(chrisId, "STUDENT");
        advisorId = users.save(new User("bill@tulane.edu", "not-a-real-hash", "ADVISOR", "Bill Hudlow")).getId();
        advisor = TestTokens.bearer(advisorId, "ADVISOR");
        long otherId = users.save(new User("kim@tulane.edu", "not-a-real-hash", "ADVISOR", "Kim Lee")).getId();
        otherAdvisor = TestTokens.bearer(otherId, "ADVISOR");
        User sarah = users.save(new User("sarah@alumni.tulane.edu", "not-a-real-hash", "ALUMNI", "Sarah Kim"));
        sarahId = sarah.getId();
        alum = TestTokens.bearer(sarahId, "ALUMNI");
        alumniProfiles.save(new AlumniProfile(sarah, "Freeman · Finance", 2016, "Goldman Sachs IBD", "New York, NY"));
        conversations.save(new Conversation(chris, sarah, "reply", "Happy to chat", OffsetDateTime.now(), true));
        mvc = MockMvcBuilders.webAppContextSetup(context)
                .apply(SecurityMockMvcConfigurers.springSecurity())
                .build();
    }

    private String book(String body) throws Exception {
        return mvc.perform(post("/advisor/appointments").header(HttpHeaders.AUTHORIZATION, advisor)
                        .contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
    }

    private String bookingFor(long studentId) {
        return "{\"studentId\":" + studentId + ",\"startsAt\":\"2026-11-18T15:30:00Z\","
                + "\"tags\":\"First session, Needs fingerprint\"}";
    }

    @Test
    void anAdvisorBooksAnAppointmentAndSeesItOnTheBoard() throws Exception {
        // Act
        String json = book(bookingFor(chrisId));

        // Assert
        org.junit.jupiter.api.Assertions.assertEquals("Chris Boudreaux", JsonPath.read(json, "$.studentName"));
        mvc.perform(get("/advisor/appointments").header(HttpHeaders.AUTHORIZATION, advisor))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].studentId").value(chrisId))
                .andExpect(jsonPath("$[0].initials").value("CB"))
                .andExpect(jsonPath("$[0].tags[1]").value("Needs fingerprint"));
    }

    @Test
    void bookingWithoutAStartTimeIsRefused() throws Exception {
        // Act and Assert
        mvc.perform(post("/advisor/appointments").header(HttpHeaders.AUTHORIZATION, advisor)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"studentId\":" + chrisId + "}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("A student and a start time are required."));
    }

    @Test
    void bookingANonStudentIsRefused() throws Exception {
        // Act and Assert
        mvc.perform(post("/advisor/appointments").header(HttpHeaders.AUTHORIZATION, advisor)
                        .contentType(MediaType.APPLICATION_JSON).content(bookingFor(advisorId)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("That student does not exist."));
    }

    @Test
    void anUnreadableBookingIsRefused() throws Exception {
        // Act and Assert
        mvc.perform(post("/advisor/appointments").header(HttpHeaders.AUTHORIZATION, advisor)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"startsAt\":\"not a time\"}"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void anAdvisorCancelsTheirOwnAppointment() throws Exception {
        // Arrange
        long id = ((Number) JsonPath.read(book(bookingFor(chrisId)), "$.id")).longValue();

        // Act and Assert
        mvc.perform(delete("/advisor/appointments/" + id).header(HttpHeaders.AUTHORIZATION, advisor))
                .andExpect(status().isNoContent());
        mvc.perform(get("/advisor/appointments").header(HttpHeaders.AUTHORIZATION, advisor))
                .andExpect(jsonPath("$", hasSize(0)));
        mvc.perform(delete("/advisor/appointments/" + id).header(HttpHeaders.AUTHORIZATION, advisor))
                .andExpect(status().isNotFound());
    }

    @Test
    void anotherAdvisorCannotCancelIt() throws Exception {
        // Arrange
        long id = ((Number) JsonPath.read(book(bookingFor(chrisId)), "$.id")).longValue();

        // Act and Assert
        mvc.perform(delete("/advisor/appointments/" + id).header(HttpHeaders.AUTHORIZATION, otherAdvisor))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.message").value("Appointment not found."));
    }

    @Test
    void theAlumniDatabaseListsAlumniWithTheirStudentCount() throws Exception {
        // Act and Assert
        mvc.perform(get("/advisor/alumni").header(HttpHeaders.AUTHORIZATION, advisor))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].name").value("Sarah Kim"))
                .andExpect(jsonPath("$[0].currentRole").value("Goldman Sachs IBD"))
                .andExpect(jsonPath("$[0].gradYear").value(2016))
                .andExpect(jsonPath("$[0].studentCount").value(1));
    }

    @Test
    void aStudentIsRefusedTheBoardAndTheAlumniDatabase() throws Exception {
        // Act and Assert
        mvc.perform(get("/advisor/appointments").header(HttpHeaders.AUTHORIZATION, student))
                .andExpect(status().isForbidden());
        mvc.perform(get("/advisor/alumni").header(HttpHeaders.AUTHORIZATION, student))
                .andExpect(status().isForbidden());
        mvc.perform(post("/advisor/appointments").header(HttpHeaders.AUTHORIZATION, student)
                        .contentType(MediaType.APPLICATION_JSON).content(bookingFor(chrisId)))
                .andExpect(status().isForbidden());
    }

    @Test
    void withoutATokenTheBoardAsksForSignIn() throws Exception {
        // Act and Assert
        mvc.perform(get("/advisor/appointments")).andExpect(status().isUnauthorized());
        mvc.perform(get("/advisor/alumni")).andExpect(status().isUnauthorized());
    }

    private org.springframework.test.web.servlet.ResultActions finish(long id, String caller, String body) throws Exception {
        return mvc.perform(post("/advisor/appointments/" + id + "/finish").header(HttpHeaders.AUTHORIZATION, caller)
                .contentType(MediaType.APPLICATION_JSON).content(body));
    }

    private long booked() throws Exception {
        return ((Number) JsonPath.read(book(bookingFor(chrisId)), "$.id")).longValue();
    }

    private static final String LATER = OffsetDateTime.now().plusDays(7).withNano(0).toString();

    @Test
    void finishingASessionSavesPrivateNotesNewTagsAndBooksTheNextOne() throws Exception {
        // Arrange
        long id = booked();

        // Act
        finish(id, advisor, "{\"tags\":\"Goldman Round 2 prep, LBO drill\",\"notes\":\"Walked the LBO model twice.\","
                + "\"nextStartsAt\":\"" + LATER + "\"}")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.finished.id").value(id))
                .andExpect(jsonPath("$.finished.notes").value("Walked the LBO model twice."))
                .andExpect(jsonPath("$.finished.endedAt").value(notNullValue()))
                .andExpect(jsonPath("$.finished.tags[1]").value("LBO drill"))
                .andExpect(jsonPath("$.next.studentId").value(chrisId))
                .andExpect(jsonPath("$.next.endedAt").value(nullValue()));

        // Assert
        mvc.perform(get("/advisor/appointments").header(HttpHeaders.AUTHORIZATION, advisor))
                .andExpect(jsonPath("$", hasSize(2)))
                .andExpect(jsonPath("$[0].notes").value("Walked the LBO model twice."))
                .andExpect(jsonPath("$[0].endedAt").value(notNullValue()))
                .andExpect(jsonPath("$[1].notes").value(nullValue()))
                .andExpect(jsonPath("$[1].endedAt").value(nullValue()));
    }

    @Test
    void finishingWithNextTagsTagsTheNextSession() throws Exception {
        // Arrange
        long id = booked();

        // Act and Assert
        finish(id, advisor, "{\"tags\":\"First session\",\"nextStartsAt\":\"" + LATER
                + "\",\"nextTags\":\"Mock technical screen\"}")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.next.tags", hasSize(1)))
                .andExpect(jsonPath("$.next.tags[0]").value("Mock technical screen"));
    }

    @Test
    void finishingWithNoNextTimeBooksNothingMore() throws Exception {
        // Arrange
        long id = booked();

        // Act and Assert
        finish(id, advisor, "{\"tags\":\"First session\",\"notes\":null,\"nextStartsAt\":null}")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.next").value(nullValue()));
        mvc.perform(get("/advisor/appointments").header(HttpHeaders.AUTHORIZATION, advisor))
                .andExpect(jsonPath("$", hasSize(1)));
    }

    @Test
    void aStudentNeverSeesTheAdvisorsNotes() throws Exception {
        // Arrange
        long id = booked();
        finish(id, advisor, "{\"tags\":\"First session\",\"notes\":\"Private to the advisor\"}").andExpect(status().isOk());

        // Act and Assert
        mvc.perform(get("/me/appointments").header(HttpHeaders.AUTHORIZATION, student))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].notes").doesNotExist());
        mvc.perform(get("/account").header(HttpHeaders.AUTHORIZATION, student))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.appointments", hasSize(1)))
                .andExpect(content().string(not(org.hamcrest.Matchers.containsString("Private to the advisor"))));
    }

    @Test
    void finishingTwiceIsAConflict() throws Exception {
        // Arrange
        long id = booked();
        finish(id, advisor, "{}").andExpect(status().isOk());

        // Act and Assert
        finish(id, advisor, "{}").andExpect(status().isConflict())
                .andExpect(jsonPath("$.message").value("That session is already finished."));
    }

    @Test
    void notesThatAreTooLongAreRefused() throws Exception {
        // Arrange
        long id = booked();

        // Act and Assert
        finish(id, advisor, "{\"notes\":\"" + "a".repeat(4001) + "\"}").andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Notes are too long."));
    }

    @Test
    void aNextTimeThatIsNotATimeOrIsPastIsRefused() throws Exception {
        // Arrange
        long id = booked();

        // Act and Assert
        for (String bad : java.util.List.of("next Tuesday", "2020-01-01T10:00:00Z")) {
            finish(id, advisor, "{\"nextStartsAt\":\"" + bad + "\"}").andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.message").value("Pick a time in the future."));
        }
        mvc.perform(get("/advisor/appointments").header(HttpHeaders.AUTHORIZATION, advisor))
                .andExpect(jsonPath("$[0].endedAt").value(nullValue()));
    }

    @Test
    void anotherAdvisorCannotFinishIt() throws Exception {
        // Arrange
        long id = booked();

        // Act and Assert
        finish(id, otherAdvisor, "{}").andExpect(status().isNotFound())
                .andExpect(jsonPath("$.message").value("Appointment not found."));
    }

    @Test
    void aStudentOrAnAlumIsRefusedEveryAdvisorPath() throws Exception {
        // Arrange
        long id = booked();

        // Act and Assert
        for (String caller : java.util.List.of(student, alum)) {
            mvc.perform(get("/advisor/appointments").header(HttpHeaders.AUTHORIZATION, caller))
                    .andExpect(status().isForbidden());
            mvc.perform(get("/advisor/alumni").header(HttpHeaders.AUTHORIZATION, caller))
                    .andExpect(status().isForbidden());
            mvc.perform(get("/advisor/logs").header(HttpHeaders.AUTHORIZATION, caller))
                    .andExpect(status().isForbidden());
            mvc.perform(post("/advisor/huddles").header(HttpHeaders.AUTHORIZATION, caller)
                            .contentType(MediaType.APPLICATION_JSON).content("{\"userId\":" + chrisId + "}"))
                    .andExpect(status().isForbidden());
            finish(id, caller, "{}").andExpect(status().isForbidden());
        }
    }

    @Test
    void aHuddleWithAnAlumStaysOutOfTheRosterReportsAndPerformance() throws Exception {
        // Arrange: a session with the alum that started a minute ago and was finished
        long huddle = ((Number) JsonPath.read(mvc.perform(post("/advisor/huddles").header(HttpHeaders.AUTHORIZATION, advisor)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"userId\":" + sarahId + "}"))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString(), "$.appointmentId")).longValue();
        finish(huddle, advisor, "{\"notes\":\"Talked about mentoring\"}").andExpect(status().isOk());

        // Act and Assert
        mvc.perform(get("/advisor/reports/students").header(HttpHeaders.AUTHORIZATION, advisor))
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].name").value("Chris Boudreaux"))
                .andExpect(jsonPath("$[0].appointments").value(0));
        mvc.perform(get("/advisor/logs").header(HttpHeaders.AUTHORIZATION, advisor))
                .andExpect(jsonPath("$[*].actor", not(hasItem("Sarah Kim"))));
        mvc.perform(get("/advisor/insights/performance").header(HttpHeaders.AUTHORIZATION, advisor))
                .andExpect(jsonPath("$.appointmentsTotal").value(0))
                .andExpect(jsonPath("$.studentsSeen").value(0))
                .andExpect(jsonPath("$.coveragePercent").value(0));
        mvc.perform(get("/advisor/students").header(HttpHeaders.AUTHORIZATION, advisor))
                .andExpect(jsonPath("$[*].name", not(hasItem("Sarah Kim"))));
        mvc.perform(get("/advisor/appointments").header(HttpHeaders.AUTHORIZATION, advisor))
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].studentName").value("Sarah Kim"));
    }
}
