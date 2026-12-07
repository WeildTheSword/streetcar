package com.streetcar.backend.service;

import com.streetcar.backend.model.SupabaseUser;
import com.streetcar.backend.model.User;
import com.streetcar.backend.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.dao.QueryTimeoutException;
import org.springframework.test.util.ReflectionTestUtils;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/** The linker with its users table and Supabase mocked, so only its own decisions are tested. */
@ExtendWith(OutputCaptureExtension.class)
class SupabaseAccountLinkerTest {
    private static final UUID SUB = UUID.fromString("6f1d4a0e-58a5-4c55-9d7e-0a1b2c3d4e5f");
    private static final String PASSWORD = "streetcar";

    private UserRepository users;
    private SupabaseAuthClient supabase;
    private SupabaseAccountLinker linker;

    /** The users table, by email, holding every seeded person unless a test changes it. */
    private final Map<String, User> rows = new HashMap<>();
    private final List<SupabaseUser> supabaseUsers = new ArrayList<>();

    @BeforeEach
    void setUp() {
        users = mock(UserRepository.class);
        supabase = mock(SupabaseAuthClient.class);
        when(supabase.canManageUsers()).thenReturn(true);
        when(supabase.listUsers()).thenReturn(supabaseUsers);
        when(supabase.createUser(anyString(), anyString(), anyLong())).thenAnswer(call -> UUID.randomUUID());
        when(users.findByEmail(anyString())).thenAnswer(call -> Optional.ofNullable(rows.get(call.<String>getArgument(0))));
        long id = 1;
        for (DirectorySeedData.Alum alum : DirectorySeedData.ALUMNI) {
            row(id++, alum.email(), "ALUMNI", alum.name(), null);
        }
        for (DirectorySeedData.SeedStudent student : DirectorySeedData.STUDENTS) {
            row(id++, student.email(), "STUDENT", student.name(), null);
        }
        linker = new SupabaseAccountLinker(users, supabase);
    }

    private User row(long id, String email, String role, String name, UUID supabaseId) {
        User user = new User(email, null, role, name);
        ReflectionTestUtils.setField(user, "id", id);
        ReflectionTestUtils.setField(user, "supabaseId", supabaseId);
        rows.put(email, user);
        return user;
    }

    private User seeded(String email) {
        return rows.get(email);
    }

    @Test
    void everySeededPersonWithoutASupabaseUserGetsOneWithTheSeedPassword() {
        // Act
        linker.linkAll();

        // Assert
        int seeded = DirectorySeedData.emails().size();
        verify(supabase, times(seeded)).createUser(anyString(), eq(PASSWORD), anyLong());
        verify(users, times(seeded)).linkToSupabase(anyLong(), any(UUID.class));
        User david = seeded("david.chen@tulane.edu");
        verify(supabase).createUser("david.chen@tulane.edu", PASSWORD, david.getId());
        verify(supabase, never()).updateUser(any(), anyString(), anyString(), anyLong());
    }

    @Test
    void aLinkedPersonHasTheirEmailAndPasswordResetAndKeepsTheirId() {
        // Arrange
        User alex = row(10, "alex.park@tulane.edu", "STUDENT", "Alex Park", SUB);
        supabaseUsers.add(new SupabaseUser(SUB, "alex.park@tulane.edu", 10L));

        // Act
        linker.linkAll();

        // Assert
        verify(supabase).updateUser(SUB, "alex.park@tulane.edu", PASSWORD, alex.getId());
        verify(supabase, never()).createUser(eq("alex.park@tulane.edu"), anyString(), anyLong());
        verify(users, never()).linkToSupabase(eq(10L), any());
    }

    @Test
    void anAlumnusCreatedUnderTheOldAddressMovesToTulaneEdu() {
        // Arrange: made before SCRUM-174, under @alumni.tulane.edu, and the row left unlinked
        User rahul = seeded("rahul.patel@tulane.edu");
        supabaseUsers.add(new SupabaseUser(SUB, "rahul.patel@alumni.tulane.edu", rahul.getId()));

        // Act
        linker.linkAll();

        // Assert
        verify(supabase).updateUser(SUB, "rahul.patel@tulane.edu", PASSWORD, rahul.getId());
        verify(users).linkToSupabase(rahul.getId(), SUB);
        verify(supabase, never()).createUser(eq("rahul.patel@tulane.edu"), anyString(), anyLong());
    }

    @Test
    void aUserThisBackendMadeForAnEarlierRowIsTakenOver() {
        // Arrange: the database was recreated, so the marker names a row id that is gone
        User anna = seeded("anna.chen@tulane.edu");
        supabaseUsers.add(new SupabaseUser(SUB, "anna.chen@tulane.edu", 999L));

        // Act
        linker.linkAll();

        // Assert
        verify(supabase).updateUser(SUB, "anna.chen@tulane.edu", PASSWORD, anna.getId());
        verify(users).linkToSupabase(anna.getId(), SUB);
    }

    @Test
    void aLinkedUserMarkedForAnotherRowIsStillTheSeededPersons() {
        // Arrange: the service role made it, for a row id from another database
        User sarah = row(40, "sarah.goldberg@tulane.edu", "ALUMNI", "Sarah Goldberg", SUB);
        supabaseUsers.add(new SupabaseUser(SUB, "sarah.goldberg@tulane.edu", 3L));

        // Act
        linker.linkAll();

        // Assert
        verify(supabase).updateUser(SUB, "sarah.goldberg@tulane.edu", PASSWORD, sarah.getId());
        verify(users, never()).linkToSupabase(eq(40L), any());
    }

    @Test
    void aUserMarkedWithTheRowIdButSomeoneElsesEmailIsNotTakenOver() {
        // Arrange: the same id in another database belongs to another person
        User david = seeded("david.chen@tulane.edu");
        supabaseUsers.add(new SupabaseUser(SUB, "somebody@tulane.edu", david.getId()));

        // Act
        linker.linkAll();

        // Assert
        verify(supabase, never()).updateUser(eq(SUB), anyString(), anyString(), anyLong());
        verify(supabase).createUser("david.chen@tulane.edu", PASSWORD, david.getId());
    }

    @Test
    void anUnmarkedUserUnderAnOldAlumniAddressIsNotTakenOver() {
        // Arrange
        User james = seeded("james.whitfield@tulane.edu");
        supabaseUsers.add(new SupabaseUser(SUB, "james.whitfield@alumni.tulane.edu", null));

        // Act
        linker.linkAll();

        // Assert
        verify(supabase, never()).updateUser(eq(SUB), anyString(), anyString(), anyLong());
        verify(supabase).createUser("james.whitfield@tulane.edu", PASSWORD, james.getId());
    }

    @Test
    void aSupabaseUserWhoSignedUpWithASeededEmailIsLeftAlone() {
        // Arrange
        supabaseUsers.add(new SupabaseUser(SUB, "diego.ramirez@tulane.edu", null));

        // Act
        linker.linkAll();

        // Assert
        verify(supabase, never()).updateUser(eq(SUB), anyString(), anyString(), anyLong());
        verify(supabase, never()).createUser(eq("diego.ramirez@tulane.edu"), anyString(), anyLong());
        verify(users, never()).linkToSupabase(seeded("diego.ramirez@tulane.edu").getId(), SUB);
    }

    @Test
    void aRowSomeoneRegisteredForThemselvesIsLeftAlone() {
        // Arrange: one signed up before the seeder ran, one took the email under another name
        row(20, "jasmine.okoye@tulane.edu", "STUDENT", "Jasmine L. Okoye", SUB);
        supabaseUsers.add(new SupabaseUser(SUB, "jasmine.okoye@tulane.edu", null));
        row(21, "james.whitfield@tulane.edu", "STUDENT", "Jim", null);

        // Act
        linker.linkAll();

        // Assert
        verify(supabase, never()).updateUser(any(), eq("jasmine.okoye@tulane.edu"), anyString(), anyLong());
        verify(supabase, never()).createUser(eq("jasmine.okoye@tulane.edu"), anyString(), anyLong());
        verify(supabase, never()).createUser(eq("james.whitfield@tulane.edu"), anyString(), anyLong());
        verify(users, never()).linkToSupabase(eq(20L), any());
        verify(users, never()).linkToSupabase(eq(21L), any());
    }

    @Test
    void aRowWhoseSupabaseUserWasDeletedGetsANewOne() {
        // Arrange
        User marcus = row(30, "marcus.okafor@tulane.edu", "ALUMNI", "Marcus Okafor", SUB);

        // Act
        linker.linkAll();

        // Assert
        verify(supabase).createUser("marcus.okafor@tulane.edu", PASSWORD, marcus.getId());
        verify(users).linkToSupabase(eq(marcus.getId()), any(UUID.class));
    }

    @Test
    void aMissingRowIsSkipped() {
        // Arrange
        rows.remove("alex.park@tulane.edu");

        // Act
        linker.linkAll();

        // Assert
        verify(supabase, never()).createUser(eq("alex.park@tulane.edu"), anyString(), anyLong());
        verify(supabase, times(DirectorySeedData.emails().size() - 1)).createUser(anyString(), anyString(), anyLong());
    }

    @Test
    void oneFailureDoesNotStopTheRest(CapturedOutput output) {
        // Arrange
        when(supabase.createUser(eq("david.chen@tulane.edu"), anyString(), anyLong()))
                .thenThrow(new ConflictException("That email already has an account."));
        when(users.linkToSupabase(eq(seeded("alex.park@tulane.edu").getId()), any()))
                .thenThrow(new QueryTimeoutException("slow"));

        // Act
        linker.linkAll();

        // Assert
        verify(supabase, times(DirectorySeedData.emails().size())).createUser(anyString(), anyString(), anyLong());
        assertTrue(output.getAll().contains("Could not link David Chen to Supabase: ConflictException"));
        assertTrue(output.getAll().contains("Could not link Alex Park to Supabase: QueryTimeoutException"));
    }

    @Test
    void supabaseBeingDownDoesNotStopTheStart() {
        // Arrange
        when(supabase.listUsers()).thenThrow(new SupabaseUnavailableException());

        // Act + Assert
        assertDoesNotThrow(() -> linker.linkAll());
        verify(supabase, never()).createUser(anyString(), anyString(), anyLong());
    }

    @Test
    void withNoServiceRoleKeyNothingIsTouched(CapturedOutput output) {
        // Arrange
        when(supabase.canManageUsers()).thenReturn(false);

        // Act
        linker.linkAll();

        // Assert
        verify(supabase, never()).listUsers();
        verify(supabase, never()).createUser(anyString(), anyString(), anyLong());
        verify(users, never()).findByEmail(anyString());
        assertTrue(output.getAll().contains("SUPABASE_SERVICE_ROLE_KEY is not set"));
    }

    @Test
    void thePasswordAndTheEmailsAreNeverLogged(CapturedOutput output) {
        // Arrange: a warning of every kind
        rows.remove("alex.park@tulane.edu");
        supabaseUsers.add(new SupabaseUser(SUB, "diego.ramirez@tulane.edu", null));
        row(21, "james.whitfield@tulane.edu", "STUDENT", "Jim", null);
        when(supabase.createUser(eq("david.chen@tulane.edu"), anyString(), anyLong()))
                .thenThrow(new IllegalArgumentException("david.chen@tulane.edu was not accepted with " + PASSWORD));

        // Act
        linker.linkAll();

        // Assert
        String logged = output.getAll();
        // "streetcar" is in every logger's package name, so look for the failure's own words instead.
        assertTrue(logged.contains("Could not link David Chen to Supabase: IllegalArgumentException"));
        assertFalse(logged.contains("was not accepted with"), "the failure's message, password and all");
        for (String email : DirectorySeedData.emails()) {
            assertFalse(logged.contains(email), email);
        }
    }
}
