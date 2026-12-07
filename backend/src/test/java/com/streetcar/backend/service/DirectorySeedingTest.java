package com.streetcar.backend.service;

import com.streetcar.backend.config.DemoAccountSeeder;
import com.streetcar.backend.model.AlumniEntry;
import com.streetcar.backend.model.AuthRequest;
import com.streetcar.backend.model.AuthResponse;
import com.streetcar.backend.model.StudentSummary;
import com.streetcar.backend.model.SupabaseSession;
import com.streetcar.backend.model.SupabaseUser;
import com.streetcar.backend.model.User;
import com.streetcar.backend.repository.SubmissionRepository;
import com.streetcar.backend.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.clearInvocations;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * A start's seeding and linking against the real tables, with Supabase played
 * by a mock that remembers the users it creates: every seeded person ends up
 * able to sign in with the seed password (SCRUM-181).
 */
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
    @Autowired
    private AuthService auth;
    @MockitoBean
    private SupabaseAuthClient supabase;

    private final List<SupabaseUser> supabaseUsers = new ArrayList<>();

    @BeforeEach
    void startWithNoAccounts() {
        submissions.deleteAll();
        users.deleteAll();
        supabaseUsers.clear();
        when(supabase.canManageUsers()).thenReturn(true);
        when(supabase.listUsers()).thenAnswer(call -> List.copyOf(supabaseUsers));
        when(supabase.createUser(anyString(), anyString(), anyLong())).thenAnswer(call -> {
            UUID id = UUID.randomUUID();
            supabaseUsers.add(new SupabaseUser(id, call.getArgument(0), call.getArgument(2)));
            return id;
        });
    }

    @Test
    void everySeededPersonGetsASupabaseUserAndNoPasswordHere() {
        // Act
        startup.run(null);

        // Assert
        List<User> seeded = users.findAll();
        assertEquals(DirectorySeedData.emails().size(), seeded.size());
        for (User user : seeded) {
            assertNull(user.getPasswordHash(), user.getEmail());
            assertNotNull(user.getSupabaseId(), user.getEmail());
            verify(supabase).createUser(user.getEmail(), DirectorySeedData.PASSWORD, user.getId());
        }
    }

    @Test
    void aSeededAlumnusSignsInWithTheSeedPassword() {
        // Arrange
        startup.run(null);
        User rahul = users.findByEmail("rahul.patel@tulane.edu").orElseThrow();
        when(supabase.signIn("rahul.patel@tulane.edu", DirectorySeedData.PASSWORD)).thenReturn(Optional.of(
                new SupabaseSession(rahul.getSupabaseId(), "the-token", Map.of("email", "rahul.patel@tulane.edu"))));

        // Act
        AuthResponse signedIn = auth.signIn(new AuthRequest("rahul.patel@tulane.edu", DirectorySeedData.PASSWORD))
                .orElseThrow();

        // Assert
        assertEquals("ALUMNI", signedIn.role());
        assertEquals("Rahul Patel", signedIn.displayName());
        assertEquals(DirectorySeedData.emails().size(), users.count(), "no second row for the same person");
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
    void aSecondStartResetsThePasswordsAndAddsNoOneTwice() {
        // Arrange
        startup.run(null);
        UUID alex = users.findByEmail("alex.park@tulane.edu").orElseThrow().getSupabaseId();
        clearInvocations(supabase);

        // Act
        startup.run(null);

        // Assert
        assertEquals(DirectorySeedData.emails().size(), users.count());
        verify(supabase, never()).createUser(anyString(), anyString(), anyLong());
        verify(supabase).updateUser(eq(alex), eq("alex.park@tulane.edu"), eq(DirectorySeedData.PASSWORD), anyLong());
        assertEquals(alex, users.findByEmail("alex.park@tulane.edu").orElseThrow().getSupabaseId());
    }

    @Test
    void aRowSomeoneRegisteredWithASeededEmailIsNotLinked() {
        // Arrange: signed up before the seeder ran, so the seeder keeps their row
        UUID theirs = UUID.randomUUID();
        users.save(User.fromSupabase(theirs, "diego.ramirez@tulane.edu", "STUDENT", "Diego Ramirez"));
        supabaseUsers.add(new SupabaseUser(theirs, "diego.ramirez@tulane.edu", null));

        // Act
        startup.run(null);

        // Assert
        verify(supabase, never()).updateUser(eq(theirs), anyString(), anyString(), anyLong());
        verify(supabase, never()).createUser(eq("diego.ramirez@tulane.edu"), any(), anyLong());
        assertEquals(theirs, users.findByEmail("diego.ramirez@tulane.edu").orElseThrow().getSupabaseId());
    }
}
