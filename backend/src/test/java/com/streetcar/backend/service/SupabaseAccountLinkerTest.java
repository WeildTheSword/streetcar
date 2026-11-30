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

    private UserRepository users;
    private SupabaseAuthClient supabase;
    private SupabaseAccountLinker linker;

    @BeforeEach
    void setUp() {
        users = mock(UserRepository.class);
        supabase = mock(SupabaseAuthClient.class);
        when(supabase.canManageUsers()).thenReturn(true);
        when(users.linkToSupabase(anyLong(), any())).thenReturn(1);
        linker = new SupabaseAccountLinker(users, supabase);
    }

    private static User row(long id, String email) {
        User user = new User(email, "$2a$10$hash" + id, "STUDENT", "Someone");
        ReflectionTestUtils.setField(user, "id", id);
        return user;
    }

    private void unlinked(User... rows) {
        when(users.findBySupabaseIdIsNullAndPasswordHashIsNotNull()).thenReturn(List.of(rows));
    }

    @Test
    void anUnlinkedRowGetsASupabaseUserWithItsOwnHash() {
        // Arrange
        unlinked(row(4, "morgan@tulane.edu"));
        when(supabase.createUser("morgan@tulane.edu", "$2a$10$hash4", 4)).thenReturn(SUB);

        // Act
        linker.linkAll();

        // Assert
        verify(users).linkToSupabase(4, SUB);
        verify(supabase, never()).listUsers();
    }

    @Test
    void aUserCreatedForThisRowBeforeIsLinked() {
        // Arrange: an earlier start created the user, then stopped before saving its id
        unlinked(row(4, "Morgan@Tulane.edu"));
        when(supabase.createUser(any(), any(), anyLong())).thenThrow(new ConflictException("taken"));
        when(supabase.listUsers()).thenReturn(List.of(
                new SupabaseUser(OTHER, "someone@tulane.edu", 4L), new SupabaseUser(SUB, "morgan@tulane.edu", 4L)));

        // Act
        linker.linkAll();

        // Assert
        verify(users).linkToSupabase(4, SUB);
    }

    @Test
    void aUserNotCreatedForThisRowIsNeverLinkedByEmail(CapturedOutput output) {
        // Arrange: someone signed up with the first address, the second belongs to another row, the third is gone
        unlinked(row(4, "bill.hudlow@tulane.edu"), row(5, "morgan@tulane.edu"), row(6, "gone@tulane.edu"));
        when(supabase.createUser(any(), any(), anyLong())).thenThrow(new ConflictException("taken"));
        when(supabase.listUsers()).thenReturn(List.of(
                new SupabaseUser(SUB, "bill.hudlow@tulane.edu", null), new SupabaseUser(OTHER, "morgan@tulane.edu", 9L)));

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
        unlinked(row(4, "bad"), row(5, "dup@tulane.edu"), row(6, "alex@tulane.edu"));
        when(supabase.createUser(eq("bad"), any(), anyLong())).thenThrow(new IllegalArgumentException("not an email"));
        when(supabase.createUser(eq("dup@tulane.edu"), any(), anyLong())).thenReturn(OTHER);
        when(users.linkToSupabase(5, OTHER)).thenThrow(new DataIntegrityViolationException("duplicate supabase_id"));
        when(supabase.createUser(eq("alex@tulane.edu"), any(), anyLong())).thenReturn(SUB);

        // Act
        linker.linkAll();

        // Assert
        verify(users).linkToSupabase(6, SUB);
    }

    @Test
    void aRowThatCannotBeSavedAfterATakenEmailDoesNotStopTheRest() {
        // Arrange
        unlinked(row(4, "dup@tulane.edu"), row(5, "alex@tulane.edu"));
        when(supabase.createUser(eq("dup@tulane.edu"), any(), anyLong())).thenThrow(new ConflictException("taken"));
        when(supabase.listUsers()).thenReturn(List.of(new SupabaseUser(OTHER, "dup@tulane.edu", 4L)));
        when(users.linkToSupabase(4, OTHER)).thenThrow(new DataIntegrityViolationException("duplicate supabase_id"));
        when(supabase.createUser(eq("alex@tulane.edu"), any(), anyLong())).thenReturn(SUB);

        // Act
        linker.linkAll();

        // Assert
        verify(users).linkToSupabase(5, SUB);
    }

    @Test
    void anOutageStopsTheLinkingAndNothingElse() {
        // Arrange: waiting for one timeout per row would hold the start up
        unlinked(row(4, "morgan@tulane.edu"), row(5, "alex@tulane.edu"));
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
