package com.streetcar.backend.service;

import com.streetcar.backend.config.DemoAccountSeeder;
import com.streetcar.backend.model.AlumniEntry;
import com.streetcar.backend.model.StudentSummary;
import com.streetcar.backend.model.User;
import com.streetcar.backend.repository.SubmissionRepository;
import com.streetcar.backend.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

/** A start's seeding against the real tables: profiles to browse, none of them able to sign in. */
@SpringBootTest
class DirectorySeedingTest {
    @Autowired
    private DemoAccountSeeder startup;
    @Autowired
    private UserRepository users;
    @Autowired
    private SubmissionRepository submissions;
    @Autowired
    private AlumniService alumni;
    @Autowired
    private StudentDirectoryService students;

    @BeforeEach
    void startWithNoAccounts() {
        submissions.deleteAll();
        users.deleteAll();
    }

    @Test
    void noSeededPersonHasAPasswordOrASupabaseUser() {
        // Act
        startup.run(null);

        // Assert
        List<User> seeded = users.findAll();
        assertEquals(DirectorySeedData.emails().size(), seeded.size());
        for (User user : seeded) {
            assertNull(user.getPasswordHash(), user.getEmail());
            assertNull(user.getSupabaseId(), user.getEmail());
        }
    }

    @Test
    void theSeededAlumniAndStudentsStillShowInTheirLists() {
        // Act
        startup.run(null);

        // Assert
        List<String> alumniEmails = alumni.directory().stream().map(AlumniEntry::email).toList();
        List<String> studentEmails = students.listStudents().stream().map(StudentSummary::email).toList();
        DirectorySeedData.ALUMNI.forEach(alum -> assertTrue(alumniEmails.contains(alum.email()), alum.email()));
        DirectorySeedData.STUDENTS.forEach(student -> assertTrue(studentEmails.contains(student.email()), student.email()));
        long jasmine = users.findByEmail("jasmine.okoye@tulane.edu").orElseThrow().getId();
        assertFalse(alumni.conversationsFor(jasmine).isEmpty());
    }

    @Test
    void aSecondStartAddsNoOneTwice() {
        // Arrange
        startup.run(null);

        // Act
        startup.run(null);

        // Assert
        assertEquals(DirectorySeedData.emails().size(), users.count());
    }
}
