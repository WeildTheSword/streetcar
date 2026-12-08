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
import org.springframework.http.MediaType;
import org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

import java.time.OffsetDateTime;
import java.time.temporal.ChronoUnit;

import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.nullValue;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * The huddle of an appointment under way, seen and joined by its two people and nobody else, and the
 * huddle an advisor starts at any time with a student or an alum.
 */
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
    private User dana;
    private User kim;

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
        dana = users.save(new User("dana@alumni.tulane.edu", "not-a-real-hash", "ALUMNI", "Dana Fontenot"));
        kim = users.save(new User("kim@tulane.edu", "not-a-real-hash", "ADVISOR", "Kim Lee"));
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
                .andExpect(status().isNoContent());
        mvc.perform(post("/me/huddle/join").header(HttpHeaders.AUTHORIZATION, TestTokens.bearer(sarah.getId(), "ALUMNI")))
                .andExpect(status().isNotFound());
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

    private org.springframework.test.web.servlet.ResultActions startHuddle(User advisor, long userId) throws Exception {
        return mvc.perform(post("/advisor/huddles").header(HttpHeaders.AUTHORIZATION, TestTokens.bearer(advisor.getId(), "ADVISOR"))
                .contentType(MediaType.APPLICATION_JSON).content("{\"userId\":" + userId + "}"));
    }

    @Test
    void anAdvisorStartsAHuddleWithAStudentWhoThenSeesIt() throws Exception {
        // Act
        startHuddle(bill, chris.getId())
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.you.name").value("Bill Hudlow"))
                .andExpect(jsonPath("$.you.joined").value(true))
                .andExpect(jsonPath("$.with.name").value("Chris Boudreaux"))
                .andExpect(jsonPath("$.with.joined").value(false));

        // Assert
        mvc.perform(get("/me/huddle").header(HttpHeaders.AUTHORIZATION, TestTokens.bearer(chris.getId(), "STUDENT")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.with.name").value("Bill Hudlow"))
                .andExpect(jsonPath("$.with.joined").value(true))
                .andExpect(jsonPath("$.you.joined").value(false));
        mvc.perform(get("/me/huddle").header(HttpHeaders.AUTHORIZATION, TestTokens.bearer(alex.getId(), "STUDENT")))
                .andExpect(status().isNoContent());
        assertEquals(1, appointments.count());
        assertEquals(java.util.List.of("Huddle"), appointments.findAll().get(0).getTagList());
    }

    @Test
    void anAlumSeesOnlyTheHuddleTheyAreIn() throws Exception {
        // Act
        startHuddle(bill, sarah.getId()).andExpect(status().isCreated())
                .andExpect(jsonPath("$.with.role").value("ALUMNI"));

        // Assert
        mvc.perform(get("/me/huddle").header(HttpHeaders.AUTHORIZATION, TestTokens.bearer(sarah.getId(), "ALUMNI")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.you.name").value("Sarah Kim"))
                .andExpect(jsonPath("$.with.name").value("Bill Hudlow"));
        mvc.perform(post("/me/huddle/join").header(HttpHeaders.AUTHORIZATION, TestTokens.bearer(sarah.getId(), "ALUMNI")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.you.joined").value(true));
        mvc.perform(get("/me/huddle").header(HttpHeaders.AUTHORIZATION, TestTokens.bearer(dana.getId(), "ALUMNI")))
                .andExpect(status().isNoContent());
        mvc.perform(get("/me/huddle").header(HttpHeaders.AUTHORIZATION, TestTokens.bearer(chris.getId(), "STUDENT")))
                .andExpect(status().isNoContent());
    }

    @Test
    void aHuddleWithAnAlumNeverReachesAStudentsOwnAppointments() throws Exception {
        // Arrange
        startHuddle(bill, sarah.getId()).andExpect(status().isCreated());
        String student = TestTokens.bearer(chris.getId(), "STUDENT");

        // Act and Assert
        mvc.perform(get("/me/appointments").header(HttpHeaders.AUTHORIZATION, student))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(0)));
        mvc.perform(get("/me/summary").header(HttpHeaders.AUTHORIZATION, student))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.appointments").value(0));
    }

    @Test
    void aHuddleWithSomeoneUnknownTheAdvisorThemselvesOrAnotherAdvisorIsRefused() throws Exception {
        // Act and Assert
        startHuddle(bill, 999_999).andExpect(status().isNotFound())
                .andExpect(jsonPath("$.message").value("That person was not found."));
        startHuddle(bill, bill.getId()).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Pick a student or an alum to huddle with."));
        startHuddle(bill, kim.getId()).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Pick a student or an alum to huddle with."));
        assertEquals(0, appointments.count());
    }

    @Test
    void anAdvisorAlreadyInASessionIsToldToFinishItFirst() throws Exception {
        // Arrange
        startHuddle(bill, chris.getId()).andExpect(status().isCreated());

        // Act and Assert
        startHuddle(bill, alex.getId()).andExpect(status().isConflict())
                .andExpect(jsonPath("$.message").value("Finish the session under way first."));
        assertEquals(1, appointments.count());
    }

    @Test
    void finishingTheSessionEndsTheHuddleForBothPeople() throws Exception {
        // Arrange
        long id = ((Number) com.jayway.jsonpath.JsonPath.read(startHuddle(bill, chris.getId())
                .andReturn().getResponse().getContentAsString(), "$.appointmentId")).longValue();
        String advisor = TestTokens.bearer(bill.getId(), "ADVISOR");

        // Act
        mvc.perform(post("/advisor/appointments/" + id + "/finish").header(HttpHeaders.AUTHORIZATION, advisor)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"tags\":\"Huddle\",\"notes\":\"Quick check-in\"}"))
                .andExpect(status().isOk());

        // Assert
        mvc.perform(get("/me/huddle").header(HttpHeaders.AUTHORIZATION, advisor)).andExpect(status().isNoContent());
        mvc.perform(get("/me/huddle").header(HttpHeaders.AUTHORIZATION, TestTokens.bearer(chris.getId(), "STUDENT")))
                .andExpect(status().isNoContent());
        startHuddle(bill, alex.getId()).andExpect(status().isCreated());
    }

    @Test
    void startingEarlyForABookedSessionUsesThatSessionAndOneWrapUpEndsIt() throws Exception {
        // Arrange: Chris is booked to start in five minutes
        AdvisingAppointment booked = appointments.save(new AdvisingAppointment(bill, chris,
                OffsetDateTime.now().plusMinutes(5).truncatedTo(ChronoUnit.SECONDS), "Check-in"));
        String advisor = TestTokens.bearer(bill.getId(), "ADVISOR");
        String student = TestTokens.bearer(chris.getId(), "STUDENT");

        // Act
        startHuddle(bill, chris.getId()).andExpect(status().isCreated())
                .andExpect(jsonPath("$.appointmentId").value(booked.getId()));

        // Assert: one session, under way now, for both people
        assertEquals(1, appointments.count());
        AdvisingAppointment moved = appointments.findById(booked.getId()).orElseThrow();
        org.junit.jupiter.api.Assertions.assertFalse(moved.getStartsAt().isAfter(OffsetDateTime.now()));
        assertEquals(java.util.List.of("Check-in"), moved.getTagList());
        mvc.perform(get("/me/huddle").header(HttpHeaders.AUTHORIZATION, student))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.appointmentId").value(booked.getId()))
                .andExpect(jsonPath("$.with.joined").value(true));
        mvc.perform(post("/advisor/appointments/" + booked.getId() + "/finish").header(HttpHeaders.AUTHORIZATION, advisor)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"notes\":\"Early start\"}"))
                .andExpect(status().isOk());
        mvc.perform(get("/me/huddle").header(HttpHeaders.AUTHORIZATION, advisor)).andExpect(status().isNoContent());
        mvc.perform(get("/me/huddle").header(HttpHeaders.AUTHORIZATION, student)).andExpect(status().isNoContent());
    }

    @Test
    void aSessionBookedLaterThanOneSessionAwayIsLeftWhereItIs() throws Exception {
        // Arrange: Chris is booked to start in 35 minutes
        OffsetDateTime later = OffsetDateTime.now().plusMinutes(35).truncatedTo(ChronoUnit.SECONDS);
        AdvisingAppointment booked = appointments.save(new AdvisingAppointment(bill, chris, later, "Check-in"));

        // Act
        long id = ((Number) com.jayway.jsonpath.JsonPath.read(startHuddle(bill, chris.getId()).andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString(), "$.appointmentId")).longValue();

        // Assert
        org.junit.jupiter.api.Assertions.assertNotEquals(booked.getId().longValue(), id);
        assertEquals(2, appointments.count());
        assertEquals(later.toInstant(), appointments.findById(booked.getId()).orElseThrow().getStartsAt().toInstant());
    }

    @Test
    void onlyAnAdvisorCanStartAHuddle() throws Exception {
        // Act and Assert
        for (String caller : java.util.List.of(TestTokens.bearer(chris.getId(), "STUDENT"),
                TestTokens.bearer(sarah.getId(), "ALUMNI"))) {
            mvc.perform(post("/advisor/huddles").header(HttpHeaders.AUTHORIZATION, caller)
                            .contentType(MediaType.APPLICATION_JSON).content("{\"userId\":" + alex.getId() + "}"))
                    .andExpect(status().isForbidden());
        }
        mvc.perform(post("/advisor/huddles").contentType(MediaType.APPLICATION_JSON).content("{\"userId\":1}"))
                .andExpect(status().isUnauthorized());
        assertEquals(0, appointments.count());
    }
}
