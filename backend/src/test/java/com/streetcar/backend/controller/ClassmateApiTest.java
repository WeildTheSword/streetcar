package com.streetcar.backend.controller;

import com.streetcar.backend.TestTokens;
import com.streetcar.backend.model.ScheduleEntry;
import com.streetcar.backend.model.User;
import com.streetcar.backend.model.SavedCourse;
import com.streetcar.backend.model.UserCharacter;
import com.streetcar.backend.repository.AlumniProfileRepository;
import com.streetcar.backend.repository.AppointmentRepository;
import com.streetcar.backend.repository.ConversationRepository;
import com.streetcar.backend.repository.JobApplicationRepository;
import com.streetcar.backend.repository.ResumeRepository;
import com.streetcar.backend.repository.SavedCourseRepository;
import com.streetcar.backend.repository.StudentGoalRepository;
import com.streetcar.backend.repository.StudentProfileRepository;
import com.streetcar.backend.repository.SubmissionRepository;
import com.streetcar.backend.repository.UserCharacterRepository;
import com.streetcar.backend.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpHeaders;
import org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

import java.time.OffsetDateTime;
import java.util.stream.Collectors;
import java.util.stream.IntStream;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.not;
import static org.hamcrest.Matchers.nullValue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** GET /me/classmates through the real mapping, security, query and schema.sql. */
@SpringBootTest
class ClassmateApiTest {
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
    @Autowired
    private JobApplicationRepository applications;
    @Autowired
    private ResumeRepository resumes;
    @Autowired
    private SavedCourseRepository savedCourses;
    @Autowired
    private StudentGoalRepository studentGoals;
    @Autowired
    private UserCharacterRepository userCharacters;

    private MockMvc mvc;
    private User chris;
    private User alex;
    private User jo;
    private String chrisToken;
    private String advisorToken;

    @BeforeEach
    void seedThreeStudentsAndAnAdvisor() {
        savedCourses.deleteAll();
        studentGoals.deleteAll();
        userCharacters.deleteAll();
        resumes.deleteAll();
        applications.deleteAll();
        conversations.deleteAll();
        appointments.deleteAll();
        alumniProfiles.deleteAll();
        studentProfiles.deleteAll();
        submissions.deleteAll();
        users.deleteAll();
        chris = users.save(new User("chris@tulane.edu", "not-a-real-hash", "STUDENT", "Chris Boudreaux"));
        alex = users.save(new User("alex@tulane.edu", "not-a-real-hash", "STUDENT", "Alex M. Rivera"));
        jo = users.save(new User("jo@tulane.edu", "not-a-real-hash", "STUDENT", "Jo Kim"));
        User bill = users.save(new User("bill@tulane.edu", "not-a-real-hash", "ADVISOR", "Bill Hudlow"));
        chrisToken = TestTokens.bearer(chris.getId(), "STUDENT");
        advisorToken = TestTokens.bearer(bill.getId(), "ADVISOR");
        mvc = MockMvcBuilders.webAppContextSetup(context)
                .apply(SecurityMockMvcConfigurers.springSecurity())
                .build();
    }

    private void save(User user, String crn) {
        ScheduleEntry entry = new ScheduleEntry("FINE 4170", "Financial Modeling", 3.0, null, null, "01", crn, null);
        savedCourses.save(new SavedCourse(user, crn, entry, OffsetDateTime.now()));
    }

    @Test
    void eachSectionListsTheOtherStudentsWhoSavedItWithTheirCharacterButNeverTheCaller() throws Exception {
        // Arrange
        save(chris, "12345");
        save(alex, "12345");
        save(jo, "12345");
        save(jo, "23456");
        userCharacters.save(new UserCharacter(alex, 45, "#e3b394", "#bfddf3", OffsetDateTime.now()));

        // Act and Assert
        mvc.perform(get("/me/classmates").param("keys", "12345,23456,34567").header(HttpHeaders.AUTHORIZATION, chrisToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.12345.total").value(2))
                .andExpect(jsonPath("$.12345.people", hasSize(2)))
                .andExpect(jsonPath("$.12345.people[0].name").value("Alex R."))
                .andExpect(jsonPath("$.12345.people[0].initials").value("AR"))
                .andExpect(jsonPath("$.12345.people[0].character.peepId").value(45))
                .andExpect(jsonPath("$.12345.people[0].character.skin").value("#e3b394"))
                .andExpect(jsonPath("$.12345.people[1].name").value("Jo K."))
                .andExpect(jsonPath("$.12345.people[1].character").value(nullValue()))
                .andExpect(jsonPath("$.23456.total").value(1))
                .andExpect(jsonPath("$.34567").doesNotExist())
                .andExpect(content().string(not(containsString("@"))))
                .andExpect(content().string(not(containsString("Chris"))));
    }

    @Test
    void aSectionOnlyTheCallerSavedIsLeftOutAndNoKeysAnswerEmpty() throws Exception {
        // Arrange
        save(chris, "12345");

        // Act and Assert
        mvc.perform(get("/me/classmates").param("keys", "12345").header(HttpHeaders.AUTHORIZATION, chrisToken))
                .andExpect(status().isOk())
                .andExpect(content().json("{}"));
        mvc.perform(get("/me/classmates").header(HttpHeaders.AUTHORIZATION, chrisToken))
                .andExpect(status().isOk())
                .andExpect(content().json("{}"));
    }

    @Test
    void moreThanSixtyKeysAreRefused() throws Exception {
        // Arrange
        String keys = IntStream.rangeClosed(1, 61).mapToObj(i -> "1" + i).collect(Collectors.joining(","));

        // Act and Assert
        mvc.perform(get("/me/classmates").param("keys", keys).header(HttpHeaders.AUTHORIZATION, chrisToken))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Ask about at most 60 sections at a time."));
    }

    @Test
    void onlyAStudentMayAsk() throws Exception {
        // Act and Assert
        mvc.perform(get("/me/classmates").param("keys", "12345").header(HttpHeaders.AUTHORIZATION, advisorToken))
                .andExpect(status().isForbidden());
        mvc.perform(get("/me/classmates").param("keys", "12345"))
                .andExpect(status().isUnauthorized());
    }
}
