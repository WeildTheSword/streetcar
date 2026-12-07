package com.streetcar.backend.controller;

import com.streetcar.backend.TestTokens;
import com.streetcar.backend.model.AdvisingAppointment;
import com.streetcar.backend.model.User;
import com.streetcar.backend.model.UserCharacter;
import com.streetcar.backend.repository.AppointmentRepository;
import com.streetcar.backend.repository.HuddlePresenceRepository;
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
import java.time.temporal.ChronoUnit;

import static org.hamcrest.Matchers.nullValue;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** The huddle of an appointment under way, seen and joined by its two people and nobody else. */
@SpringBootTest
class HuddleApiTest {
    @Autowired
    private WebApplicationContext context;
    @Autowired
    private UserRepository users;
    @Autowired
    private AppointmentRepository appointments;
    @Autowired
    private HuddlePresenceRepository presence;
    @Autowired
    private UserCharacterRepository characters;

    private MockMvc mvc;
    private User chris;
    private User bill;
    private User alex;
    private User sarah;

    @BeforeEach
    void seed() {
        presence.deleteAll();
        characters.deleteAll();
        appointments.deleteAll();
        users.deleteAll();
        chris = users.save(new User("chris@tulane.edu", "not-a-real-hash", "STUDENT", "Chris Boudreaux"));
        bill = users.save(new User("bill@tulane.edu", "not-a-real-hash", "ADVISOR", "Bill Hudlow"));
        alex = users.save(new User("alex@tulane.edu", "not-a-real-hash", "STUDENT", "Alex Rivera"));
        sarah = users.save(new User("sarah@alumni.tulane.edu", "not-a-real-hash", "ALUMNI", "Sarah Kim"));
        mvc = MockMvcBuilders.webAppContextSetup(context)
                .apply(SecurityMockMvcConfigurers.springSecurity())
                .build();
    }

    private void bookStartingMinutesAgo(User student, long minutes) {
        OffsetDateTime start = OffsetDateTime.now().minusMinutes(minutes).truncatedTo(ChronoUnit.SECONDS);
        appointments.save(new AdvisingAppointment(bill, student, start, "Check-in"));
    }

    @Test
    void bothPeopleSeeTheHuddleAndEachOthersArrival() throws Exception {
        // Arrange
        bookStartingMinutesAgo(chris, 5);
        characters.save(new UserCharacter(bill, 13, "#e3b394", "#bfddf3", OffsetDateTime.now()));
        String student = TestTokens.bearer(chris.getId(), "STUDENT");
        String advisor = TestTokens.bearer(bill.getId(), "ADVISOR");

        // Act and Assert: nobody in yet
        mvc.perform(get("/me/huddle").header(HttpHeaders.AUTHORIZATION, student))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.you.name").value("Chris Boudreaux"))
                .andExpect(jsonPath("$.you.character").value(nullValue()))
                .andExpect(jsonPath("$.with.name").value("Bill Hudlow"))
                .andExpect(jsonPath("$.with.initials").value("BH"))
                .andExpect(jsonPath("$.with.role").value("ADVISOR"))
                .andExpect(jsonPath("$.with.character.peepId").value(13))
                .andExpect(jsonPath("$.with.joined").value(false));

        // Act and Assert: the advisor joins and the student sees it
        mvc.perform(post("/me/huddle/join").header(HttpHeaders.AUTHORIZATION, advisor))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.you.joined").value(true));
        mvc.perform(post("/me/huddle/join").header(HttpHeaders.AUTHORIZATION, advisor))
                .andExpect(status().isOk());
        assertEquals(1, presence.count());
        mvc.perform(get("/me/huddle").header(HttpHeaders.AUTHORIZATION, student))
                .andExpect(jsonPath("$.with.joined").value(true))
                .andExpect(jsonPath("$.you.joined").value(false));

        // Act and Assert: the advisor leaves
        mvc.perform(post("/me/huddle/leave").header(HttpHeaders.AUTHORIZATION, advisor))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.you.joined").value(false));
        assertEquals(0, presence.count());
    }

    @Test
    void anotherStudentOrAnAlumCannotSeeOrJoinIt() throws Exception {
        // Arrange
        bookStartingMinutesAgo(chris, 5);

        // Act and Assert
        mvc.perform(get("/me/huddle").header(HttpHeaders.AUTHORIZATION, TestTokens.bearer(alex.getId(), "STUDENT")))
                .andExpect(status().isNoContent());
        mvc.perform(post("/me/huddle/join").header(HttpHeaders.AUTHORIZATION, TestTokens.bearer(alex.getId(), "STUDENT")))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.message").value("There is no huddle under way right now."));
        mvc.perform(get("/me/huddle").header(HttpHeaders.AUTHORIZATION, TestTokens.bearer(sarah.getId(), "ALUMNI")))
                .andExpect(status().isForbidden());
        mvc.perform(get("/me/huddle")).andExpect(status().isUnauthorized());
        assertEquals(0, presence.count());
    }

    @Test
    void aSessionThatEndedOrHasNotStartedHasNoHuddle() throws Exception {
        // Arrange: one began 31 minutes ago, past its 30, and one begins in 10
        bookStartingMinutesAgo(chris, 31);
        bookStartingMinutesAgo(chris, -10);
        String student = TestTokens.bearer(chris.getId(), "STUDENT");

        // Act and Assert
        mvc.perform(get("/me/huddle").header(HttpHeaders.AUTHORIZATION, student)).andExpect(status().isNoContent());
        mvc.perform(post("/me/huddle/leave").header(HttpHeaders.AUTHORIZATION, student)).andExpect(status().isNoContent());
    }
}
