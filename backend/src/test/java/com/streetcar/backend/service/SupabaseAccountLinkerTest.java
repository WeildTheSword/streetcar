package com.streetcar.backend.service;

import com.streetcar.backend.model.SupabaseUser;
import com.streetcar.backend.model.User;
import com.streetcar.backend.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.dao.QueryTimeoutException;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.util.ReflectionTestUtils;

import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

@ExtendWith(OutputCaptureExtension.class)
class SupabaseAccountLinkerTest {
    private static final UUID SUB = UUID.fromString("6f1d4a0e-58a5-4c55-9d7e-0a1b2c3d4e5f");
    private static final UUID OTHER = UUID.fromString("11111111-58a5-4c55-9d7e-0a1b2c3d4e5f");

    /** The weakest strength BCrypt allows, only to keep the tests quick. */
    private static final PasswordEncoder PASSWORDS = new BCryptPasswordEncoder(4);
    private static final String SEEDED_HASH = PASSWORDS.encode(DirectorySeedData.PASSWORD);
    private static final String OTHER_HASH = PASSWORDS.encode("a password of their own");

    private UserRepository users;
    private SupabaseAuthClient supabase;
    private SupabaseAccountLinker linker;

    @BeforeEach
    void setUp() {
        users = mock(UserRepository.class);
        supabase = mock(SupabaseAuthClient.class);
        when(supabase.canManageUsers()).thenReturn(true);
        when(users.linkToSupabase(anyLong(), any())).thenReturn(1);
        linker = new SupabaseAccountLinker(users, supabase, PASSWORDS);
    }

    private static User row(long id, String email, String hash, String role, String name) {
        User user = new User(email, hash, role, name);
        ReflectionTestUtils.setField(user, "id", id);
        return user;
    }

    private static User jasmine(long id) {
        return row(id, "jasmine.okoye@tulane.edu", SEEDED_HASH, "STUDENT", "Jasmine L. Okoye");
    }

    private static User david(long id) {
        return row(id, "david.chen@alumni.tulane.edu", SEEDED_HASH, "ALUMNI", "David Chen");
    }

    private static User diego(long id) {
        return row(id, "diego.ramirez@tulane.edu", SEEDED_HASH, "STUDENT", "Diego Ramirez");
    }

    private static User alex(long id) {
        return row(id, "alex.park@tulane.edu", SEEDED_HASH, "STUDENT", "Alex Park");
    }

    private static User goldberg(long id) {
        return row(id, "sarah.goldberg@alumni.tulane.edu", SEEDED_HASH, "ALUMNI", "Sarah Goldberg");
    }

    private void unlinked(User... rows) {
        when(users.findBySupabaseIdIsNullAndPasswordHashIsNotNull()).thenReturn(List.of(rows));
    }

    @Test
    void anUnlinkedRowGetsASupabaseUserWithItsOwnHash() {
        // Arrange
        unlinked(jasmine(4));
        when(supabase.createUser("jasmine.okoye@tulane.edu", SEEDED_HASH, 4)).thenReturn(SUB);

        // Act
        linker.linkAll();

        // Assert
        verify(users).linkToSupabase(4, SUB);
        verify(supabase, never()).listUsers();
    }

    @Test
    void everyKindOfSeededRowIsLinked() {
        // Arrange: students and alumni from the directory
        unlinked(jasmine(4), david(5), diego(6), goldberg(7));
        when(supabase.createUser(any(), any(), anyLong())).thenReturn(SUB);

        // Act
        linker.linkAll();

        // Assert
        for (long id = 4; id <= 7; id++) {
            verify(users).linkToSupabase(id, SUB);
        }
    }

    @Test
    void theDemoMdAccountsAreNotSeededAnyMoreSoARowWithOneOfTheirEmailsIsNotLinked() {
        // Arrange: a leftover row of a removed demo account, still holding the shared demo password
        unlinked(row(4, "morgan@tulane.edu", SEEDED_HASH, "STUDENT", "Morgan A. Thibodaux"),
                row(5, "sarah.kim@alumni.tulane.edu", SEEDED_HASH, "ALUMNI", "Sarah Kim"));

        // Act
        linker.linkAll();

        // Assert
        verify(supabase, never()).createUser(any(), any(), anyLong());
        verify(users, never()).linkToSupabase(anyLong(), any());
    }

    @Test
    void aSelfRegisteredRowIsNotLinked() {
        // Arrange: its email was never verified, even if it took the demo password
        unlinked(row(4, "someone@tulane.edu", SEEDED_HASH, "STUDENT", "Someone"));

        // Act
        linker.linkAll();

        // Assert
        verify(supabase, never()).createUser(any(), any(), anyLong());
        verify(users, never()).linkToSupabase(anyLong(), any());
    }

    @Test
    void aSelfRegisteredRowHoldingASeededEmailWithItsOwnPasswordIsNotLinked() {
        // Arrange
        unlinked(row(4, "david.chen@alumni.tulane.edu", OTHER_HASH, "ALUMNI", "David Chen"));

        // Act
        linker.linkAll();

        // Assert
        verify(supabase, never()).createUser(any(), any(), anyLong());
    }

    @Test
    void aSelfRegisteredRowHoldingASeededEmailUnderAnotherRoleIsNotLinked() {
        // Arrange: a sign-up can ask to be an advisor, but never an alumna
        unlinked(row(4, "sarah.goldberg@alumni.tulane.edu", SEEDED_HASH, "ADVISOR", "Sarah Goldberg"));

        // Act
        linker.linkAll();

        // Assert
        verify(supabase, never()).createUser(any(), any(), anyLong());
    }

    @Test
    void aSelfRegisteredRowHoldingASeededEmailUnderAnotherNameIsNotLinked() {
        // Arrange
        unlinked(row(4, "diego.ramirez@tulane.edu", SEEDED_HASH, "STUDENT", "Someone Else"));

        // Act
        linker.linkAll();

        // Assert
        verify(supabase, never()).createUser(any(), any(), anyLong());
    }

    @Test
    void aSelfRegisteredRowIsNotLinkedToASupabaseUserThatNamesIt() {
        // Arrange
        unlinked(row(4, "someone@tulane.edu", OTHER_HASH, "STUDENT", "Someone"));
        when(supabase.createUser(any(), any(), anyLong())).thenThrow(new ConflictException("taken"));
        when(supabase.listUsers()).thenReturn(List.of(new SupabaseUser(SUB, "someone@tulane.edu", 4L)));

        // Act
        linker.linkAll();

        // Assert
        verify(users, never()).linkToSupabase(anyLong(), any());
    }

    @Test
    void rowsLeftAloneAreCountedWithoutTheirEmails(CapturedOutput output) {
        // Arrange
        unlinked(row(4, "someone@tulane.edu", OTHER_HASH, "STUDENT", "Someone"), jasmine(5),
                row(6, "diego.ramirez@tulane.edu", OTHER_HASH, "STUDENT", "Diego Ramirez"));
        when(supabase.createUser(any(), any(), anyLong())).thenReturn(SUB);

        // Act
        linker.linkAll();

        // Assert
        verify(users).linkToSupabase(5, SUB);
        assertTrue(output.getAll().contains("Left 2 users rows unlinked"));
        assertFalse(output.getAll().contains("tulane.edu"), "the log must not name the emails");
    }

    @Test
    void aUserCreatedForThisRowBeforeIsLinked() {
        // Arrange: an earlier start created the user, then stopped before saving its id
        unlinked(jasmine(4));
        when(supabase.createUser(any(), any(), anyLong())).thenThrow(new ConflictException("taken"));
        when(supabase.listUsers()).thenReturn(List.of(
                new SupabaseUser(OTHER, "someone@tulane.edu", 4L), new SupabaseUser(SUB, "Jasmine.Okoye@Tulane.edu", 4L)));

        // Act
        linker.linkAll();

        // Assert
        verify(users).linkToSupabase(4, SUB);
    }

    @Test
    void aUserNotCreatedForThisRowIsNeverLinkedByEmail(CapturedOutput output) {
        // Arrange: someone signed up with the first address, the second belongs to another row, the third is gone
        unlinked(david(4), jasmine(5), alex(6));
        when(supabase.createUser(any(), any(), anyLong())).thenThrow(new ConflictException("taken"));
        when(supabase.listUsers()).thenReturn(List.of(
                new SupabaseUser(SUB, "david.chen@alumni.tulane.edu", null), new SupabaseUser(OTHER, "jasmine.okoye@tulane.edu", 9L)));

        // Act
        linker.linkAll();

        // Assert
        verify(users, never()).linkToSupabase(anyLong(), any());
        verify(supabase, times(1)).listUsers();
        assertTrue(output.getAll().contains("users row 4"));
        assertFalse(output.getAll().contains("tulane.edu"), "the warning must not name the email");
    }

    @Test
    void oneRowFailingDoesNotStopTheRest() {
        // Arrange
        unlinked(jasmine(4), diego(5), alex(6));
        when(supabase.createUser(eq("jasmine.okoye@tulane.edu"), any(), anyLong())).thenThrow(new IllegalArgumentException("not an email"));
        when(supabase.createUser(eq("diego.ramirez@tulane.edu"), any(), anyLong())).thenReturn(OTHER);
        when(users.linkToSupabase(5, OTHER)).thenThrow(new DataIntegrityViolationException("duplicate supabase_id"));
        when(supabase.createUser(eq("alex.park@tulane.edu"), any(), anyLong())).thenReturn(SUB);

        // Act
        linker.linkAll();

        // Assert
        verify(users).linkToSupabase(6, SUB);
    }

    @Test
    void aRowThatCannotBeSavedAfterATakenEmailDoesNotStopTheRest() {
        // Arrange
        unlinked(diego(4), alex(5));
        when(supabase.createUser(eq("diego.ramirez@tulane.edu"), any(), anyLong())).thenThrow(new ConflictException("taken"));
        when(supabase.listUsers()).thenReturn(List.of(new SupabaseUser(OTHER, "diego.ramirez@tulane.edu", 4L)));
        when(users.linkToSupabase(4, OTHER)).thenThrow(new DataIntegrityViolationException("duplicate supabase_id"));
        when(supabase.createUser(eq("alex.park@tulane.edu"), any(), anyLong())).thenReturn(SUB);

        // Act
        linker.linkAll();

        // Assert
        verify(users).linkToSupabase(5, SUB);
    }

    @Test
    void anOutageStopsTheLinkingAndNothingElse() {
        // Arrange: waiting for one timeout per row would hold the start up
        unlinked(jasmine(4), alex(5));
        when(supabase.createUser(any(), any(), anyLong())).thenThrow(new SupabaseUnavailableException());

        // Act
        linker.linkAll();

        // Assert
        verify(supabase, times(1)).createUser(any(), any(), anyLong());
        verify(users, never()).linkToSupabase(anyLong(), any());
    }

    @Test
    void aDatabaseFailureDoesNotStopTheStart() {
        // Arrange
        when(users.findBySupabaseIdIsNullAndPasswordHashIsNotNull()).thenThrow(new QueryTimeoutException("too slow"));

        // Act
        linker.linkAll();

        // Assert
        verify(supabase, never()).createUser(any(), any(), anyLong());
    }

    @Test
    void withNoServiceRoleKeyNothingIsLinked() {
        // Arrange
        when(supabase.canManageUsers()).thenReturn(false);

        // Act
        linker.linkAll();

        // Assert
        verifyNoInteractions(users);
    }
}
