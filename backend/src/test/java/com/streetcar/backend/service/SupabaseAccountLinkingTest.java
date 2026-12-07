package com.streetcar.backend.service;

import com.streetcar.backend.config.DemoAccountSeeder;
import com.streetcar.backend.model.User;
import com.streetcar.backend.repository.SubmissionRepository;
import com.streetcar.backend.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.startsWith;
import static org.mockito.Mockito.clearInvocations;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/** A start's seeding and linking against the real users table. */
@SpringBootTest
class SupabaseAccountLinkingTest {
    @Autowired
    private DemoAccountSeeder startup;
    @Autowired
    private UserRepository users;
    @Autowired
    private SubmissionRepository submissions;
    @Autowired
    private PasswordEncoder passwords;
    @MockitoBean
    private SupabaseAuthClient supabase;

    @BeforeEach
    void startWithNoAccounts() {
        submissions.deleteAll();
        users.deleteAll();
        when(supabase.canManageUsers()).thenReturn(true);
        when(supabase.createUser(any(), startsWith("$2"), anyLong())).thenAnswer(call -> UUID.randomUUID());
    }

    @Test
    void everySeededAccountIsLinkedAndItsHashCleared() {
        // Act
        startup.run(null);

        // Assert
        List<User> seeded = users.findAll();
        for (User user : seeded) {
            assertNotNull(user.getSupabaseId(), user.getEmail());
            assertNull(user.getPasswordHash(), user.getEmail());
            verify(supabase).createUser(eq(user.getEmail()), startsWith("$2"), eq(user.getId()));
        }
        assertEquals(DirectorySeedData.ALUMNI.size() + DirectorySeedData.STUDENTS.size(), seeded.size());
        assertTrue(seeded.stream().noneMatch(user -> user.getEmail().equals("bill.hudlow@tulane.edu")
                || user.getEmail().equals("morgan@tulane.edu")
                || user.getEmail().equals("sarah.kim@alumni.tulane.edu")), "the DEMO.md accounts are not seeded");
        assertTrue(users.countByRole("ALUMNI") > 0);
    }

    @Test
    void theNextStartLinksNothingAgain() {
        // Arrange
        startup.run(null);
        UUID alex = users.findByEmail("alex.park@tulane.edu").orElseThrow().getSupabaseId();
        clearInvocations(supabase);

        // Act
        startup.run(null);

        // Assert
        verify(supabase, never()).createUser(any(), any(), anyLong());
        assertEquals(alex, users.findByEmail("alex.park@tulane.edu").orElseThrow().getSupabaseId());
    }

    @Test
    void aSelfRegisteredRowKeepsItsHashAndGetsNoSupabaseUser() {
        // Arrange: one under its own email, one that took a seeded email before the seeder ran
        User own = selfRegistered("someone@tulane.edu", "Someone");
        User taken = selfRegistered("diego.ramirez@tulane.edu", "Diego Ramirez");

        // Act
        startup.run(null);

        // Assert
        for (User before : List.of(own, taken)) {
            User after = users.findById(before.getId()).orElseThrow();
            assertNull(after.getSupabaseId(), after.getEmail());
            assertEquals(before.getPasswordHash(), after.getPasswordHash(), after.getEmail());
            verify(supabase, never()).createUser(eq(after.getEmail()), any(), anyLong());
        }
        assertNotNull(users.findByEmail("alex.park@tulane.edu").orElseThrow().getSupabaseId());
    }

    private User selfRegistered(String email, String name) {
        return users.save(new User(email, passwords.encode("a password of their own"), "STUDENT", name));
    }

    @Test
    void aRowAlreadyLinkedKeepsItsSupabaseId() {
        // Arrange
        UUID first = UUID.randomUUID();
        long id = users.save(new User("alex@tulane.edu", "$2a$10$hash", "STUDENT", "Alex")).getId();

        // Act
        int linked = users.linkToSupabase(id, first);
        int again = users.linkToSupabase(id, UUID.randomUUID());

        // Assert
        assertEquals(1, linked);
        assertEquals(0, again);
        assertEquals(first, users.findById(id).orElseThrow().getSupabaseId());
    }
}
