package com.streetcar.backend.service;

import com.streetcar.backend.model.Advisor;
import com.streetcar.backend.model.Appointment;
import com.streetcar.backend.model.DemoUser;
import com.streetcar.backend.model.Identity;
import com.streetcar.backend.model.Student;
import com.streetcar.backend.model.TranscriptEntry;
import com.streetcar.backend.model.TranscriptTerm;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

class DemoFixturesTest {
    private DemoFixtures fixtures;

    @BeforeEach
    void setUp() {
        fixtures = new DemoFixtures();
    }

    @Test
    void usersListsOneStudentAndOneAdvisor() {
        // Arrange: fresh fixtures from setUp

        // Act
        List<String> roles = fixtures.users().stream().map(DemoUser::role).toList();

        // Assert
        assertEquals(List.of("STUDENT", "ADVISOR"), roles);
    }

    @Test
    void usersAreShownUnderTheFixtureIdentities() {
        // Arrange: fresh fixtures from setUp

        // Act
        List<Identity> shown = fixtures.users().stream()
            .map(user -> new Identity(user.displayName(), user.initials()))
            .toList();

        // Assert
        assertEquals(List.of(DemoFixtures.MORGAN, DemoFixtures.BILL), shown);
    }

    @Test
    void profilesAreShownUnderTheIdentityPassedIn() {
        // Arrange
        Identity alex = new Identity("Alex Rivera", "AR");
        Identity dana = new Identity("Dana Lee", "DL");

        // Act
        Student student = fixtures.morgan(alex, false);
        Advisor advisor = fixtures.bill(dana);
        Appointment first = fixtures.schedule(alex).get(0);

        // Assert
        assertEquals("Alex Rivera", student.name());
        assertEquals("AR", student.initials());
        assertEquals("Dana Lee", advisor.name());
        assertEquals("DL", advisor.initials());
        assertEquals("Alex Rivera", first.studentName());
    }

    @Test
    void morganCarriesTheOnboardingFlagPassedIn() {
        // Arrange
        Identity who = DemoFixtures.MORGAN;

        // Act
        Student before = fixtures.morgan(who, false);
        Student after = fixtures.morgan(who, true);

        // Assert
        assertFalse(before.onboarded());
        assertTrue(after.onboarded());
    }

    @Test
    void morgansExampleTranscriptIsAllAsWithAFourPointGpa() {
        // Arrange
        Identity who = DemoFixtures.MORGAN;

        // Act
        Student morgan = fixtures.morgan(who, false);
        List<String> grades = morgan.transcript().stream().map(TranscriptEntry::grade).distinct().toList();

        // Assert
        assertEquals(12, morgan.transcript().size());
        assertEquals(List.of("A"), grades);
        assertEquals(4.0, morgan.gpa());
        assertTrue(morgan.matchBasis().startsWith("Your 4.00 and those As in accounting"));
    }

    @Test
    void morgansTermNotesNameHerOwnTermsWithOneDeansList() {
        // Arrange
        Identity who = DemoFixtures.MORGAN;

        // Act
        Student morgan = fixtures.morgan(who, false);
        List<String> terms = morgan.transcript().stream().map(TranscriptEntry::term).distinct().toList();
        List<TranscriptTerm> notes = morgan.transcriptTerms();

        // Assert
        assertTrue(notes.stream().allMatch(n -> terms.contains(n.term())));
        assertEquals(List.of("Fall '24"),
            notes.stream().filter(TranscriptTerm::deansList).map(TranscriptTerm::term).toList());
        TranscriptTerm first = notes.get(0);
        assertEquals("Fall '23", first.term());
        assertEquals("Admitted program: A. B. Freeman School of Business, Bachelor of Science in Management",
            first.program());
        assertNull(notes.get(1).program());
        assertTrue(notes.stream().allMatch(n -> n.transferCredits().isEmpty() && n.withdrawnOn() == null));
    }

    @Test
    void morgansTermsPrintNoTotalsSoThePhoneComputesThem() {
        // Arrange
        Identity who = DemoFixtures.MORGAN;

        // Act
        List<TranscriptTerm> notes = fixtures.morgan(who, false).transcriptTerms();

        // Assert
        assertFalse(notes.isEmpty());
        assertTrue(notes.stream().allMatch(n -> n.current() == null && n.cumulative() == null));
    }

    @Test
    void advisorFeedsAreNotEmpty() {
        // Arrange: fresh fixtures from setUp

        // Act
        int updates = fixtures.updates().size();
        int radar = fixtures.alumniRadar().size();

        // Assert
        assertTrue(updates > 0);
        assertTrue(radar > 0);
    }
}
