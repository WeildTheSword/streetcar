package com.streetcar.backend.service;

import com.streetcar.backend.model.ActionItem;
import com.streetcar.backend.model.StudentAction;
import com.streetcar.backend.model.StudentActionDone;
import com.streetcar.backend.repository.StudentActionDoneRepository;
import com.streetcar.backend.repository.StudentActionRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

import java.time.Clock;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.util.List;
import java.util.NoSuchElementException;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class WeeklyActionServiceTest {
    private static final Clock CLOCK = Clock.fixed(Instant.parse("2026-12-07T15:00:00Z"), ZoneId.of("America/Chicago"));
    private static final String RESUME = "update-resume-headline";
    private static final String APPLY = "submit-4-more-ib-applications";

    private StudentActionDoneRepository rows;
    private StudentActionRepository custom;
    private WeeklyActionService service;

    @BeforeEach
    void setUp() {
        rows = mock(StudentActionDoneRepository.class);
        custom = mock(StudentActionRepository.class);
        service = new WeeklyActionService(new CurrentProfiles(new DemoFixtures()), rows, custom, CLOCK);
    }

    private static ActionItem find(List<ActionItem> actions, String key) {
        return actions.stream().filter(a -> a.key().equals(key)).findFirst().orElseThrow();
    }

    private static StudentActionDone row(long user, String key, boolean done, String at) {
        return new StudentActionDone(user, key, done, OffsetDateTime.parse(at));
    }

    @Test
    void withNoRowsTheFixtureDecidesWhatIsDone() {
        // Arrange
        when(rows.findByUserId(1L)).thenReturn(List.of());

        // Act
        List<ActionItem> actions = service.forStudent(1);

        // Assert
        assertTrue(find(actions, RESUME).done());
        assertEquals("Done Nov 12", find(actions, RESUME).meta());
        assertFalse(find(actions, APPLY).done());
    }

    @Test
    void aTickedRowMarksItDoneWithTheDayItWasTicked() {
        // Arrange
        when(rows.findByUserId(1L)).thenReturn(List.of(row(1, APPLY, true, "2026-12-07T09:00:00-06:00")));

        // Act
        ActionItem item = find(service.forStudent(1), APPLY);

        // Assert
        assertTrue(item.done());
        assertEquals("Done Dec 7", item.meta());
    }

    @Test
    void anUntickedRowOverridesAFixtureThatWasDone() {
        // Arrange
        when(rows.findByUserId(1L)).thenReturn(List.of(row(1, RESUME, false, "2026-12-07T09:00:00-06:00")));

        // Act
        ActionItem item = find(service.forStudent(1), RESUME);

        // Assert
        assertFalse(item.done());
        assertEquals("", item.meta());
    }

    @Test
    void anUntickedRowKeepsTheDueDateOfAPendingAction() {
        // Arrange
        when(rows.findByUserId(1L)).thenReturn(List.of(row(1, APPLY, false, "2026-12-07T09:00:00-06:00")));

        // Act
        ActionItem item = find(service.forStudent(1), APPLY);

        // Assert
        assertFalse(item.done());
        assertEquals("Due Fri · via 12Twenty", item.meta());
    }

    @Test
    void anotherStudentsRowsAreNeverRead() {
        // Arrange
        when(rows.findByUserId(1L)).thenReturn(List.of(row(1, APPLY, true, "2026-12-07T09:00:00-06:00")));
        when(rows.findByUserId(2L)).thenReturn(List.of());

        // Act
        ActionItem other = find(service.forStudent(2), APPLY);

        // Assert
        assertFalse(other.done());
    }

    @Test
    void tickingSavesARowForThatStudentAndReturnsTheList() {
        // Arrange
        when(rows.findByUserIdAndActionKey(1L, APPLY)).thenReturn(Optional.empty());
        ArgumentCaptor<StudentActionDone> saved = ArgumentCaptor.forClass(StudentActionDone.class);
        when(rows.findByUserId(1L)).thenAnswer(i -> List.of(row(1, APPLY, true, "2026-12-07T09:00:00-06:00")));

        // Act
        List<ActionItem> actions = service.set(1, APPLY, true);

        // Assert
        verify(rows).save(saved.capture());
        assertEquals(1L, saved.getValue().getUserId());
        assertEquals(APPLY, saved.getValue().getActionKey());
        assertTrue(saved.getValue().isDone());
        assertEquals(OffsetDateTime.now(CLOCK).toInstant(), saved.getValue().getDoneAt().toInstant());
        assertTrue(find(actions, APPLY).done());
    }

    @Test
    void tickingAgainReplacesTheExistingRow() {
        // Arrange
        StudentActionDone existing = row(1, APPLY, true, "2026-12-01T09:00:00-06:00");
        when(rows.findByUserIdAndActionKey(1L, APPLY)).thenReturn(Optional.of(existing));
        ArgumentCaptor<StudentActionDone> saved = ArgumentCaptor.forClass(StudentActionDone.class);

        // Act
        service.set(1, APPLY, false);

        // Assert
        verify(rows).save(saved.capture());
        assertFalse(saved.getValue().isDone());
        assertEquals(APPLY, saved.getValue().getActionKey());
    }

    @Test
    void anUnknownKeyIsRefusedAndNothingIsSaved() {
        // Act and Assert
        assertThrows(NoSuchElementException.class, () -> service.set(1, "no-such-action", true));
        verify(rows, never()).save(any());
    }

    private static StudentAction mine(long id, String title, String detail, String due, String doneAt) {
        StudentAction action = new StudentAction(1L, title, detail, due, OffsetDateTime.parse("2026-12-07T08:00:00-06:00"));
        org.springframework.test.util.ReflectionTestUtils.setField(action, "id", id);
        if (doneAt != null) {
            org.springframework.test.util.ReflectionTestUtils.setField(action, "doneAt", OffsetDateTime.parse(doneAt));
        }
        return action;
    }

    @Test
    void customActionsComeAfterTheFixtureOnesWithTheirKeyAndDueDate() {
        // Arrange
        when(custom.findByUserIdOrderByIdAsc(1L)).thenReturn(List.of(
            mine(7, "Call the career center", "Ask about Superday prep", "Fri", null),
            mine(9, "Read the 10-K", null, null, "2026-12-07T09:00:00-06:00")));

        // Act
        List<ActionItem> actions = service.forStudent(1);

        // Assert
        int n = actions.size();
        assertEquals(new ActionItem("c-7", "Call the career center", "Ask about Superday prep", "Due Fri", false),
            actions.get(n - 2));
        assertEquals(new ActionItem("c-9", "Read the 10-K", null, "Done Dec 7", true), actions.get(n - 1));
    }

    @Test
    void addingTrimsTheTextAndSavesItForThatStudent() {
        // Arrange
        ArgumentCaptor<StudentAction> saved = ArgumentCaptor.forClass(StudentAction.class);

        // Act
        service.add(1, "  Call the career center ", " ", " Fri ");

        // Assert
        verify(custom).save(saved.capture());
        assertEquals(1L, saved.getValue().getUserId());
        assertEquals("Call the career center", saved.getValue().getTitle());
        assertEquals(null, saved.getValue().getDetail());
        assertEquals("Fri", saved.getValue().getDue());
        assertEquals(OffsetDateTime.now(CLOCK).toInstant(), saved.getValue().getCreatedAt().toInstant());
    }

    @Test
    void addingRefusesABlankOrTooLongField() {
        // Act and Assert
        assertThrows(IllegalArgumentException.class, () -> service.add(1, "   ", null, null));
        assertThrows(IllegalArgumentException.class, () -> service.add(1, null, null, null));
        assertThrows(IllegalArgumentException.class, () -> service.add(1, "x".repeat(121), null, null));
        assertThrows(IllegalArgumentException.class, () -> service.add(1, "ok", "x".repeat(301), null));
        assertThrows(IllegalArgumentException.class, () -> service.add(1, "ok", null, "x".repeat(61)));
        verify(custom, never()).save(any());
    }

    @Test
    void tickingACustomActionStampsItsOwnRowOnlyForItsOwner() {
        // Arrange
        when(custom.markDone(eq(7L), eq(1L), any())).thenReturn(1);

        // Act
        service.set(1, "c-7", true);

        // Assert
        verify(custom).markDone(eq(7L), eq(1L), any(OffsetDateTime.class));
        verify(rows, never()).save(any());
    }

    @Test
    void untickingACustomActionClearsItsDate() {
        // Arrange
        when(custom.markDone(7L, 1L, null)).thenReturn(1);

        // Act
        service.set(1, "c-7", false);

        // Assert
        verify(custom).markDone(7L, 1L, null);
    }

    @Test
    void tickingSomeoneElsesCustomActionIsNotFound() {
        // Arrange
        when(custom.markDone(eq(7L), eq(2L), any())).thenReturn(0);

        // Act and Assert
        assertThrows(NoSuchElementException.class, () -> service.set(2, "c-7", true));
        assertThrows(NoSuchElementException.class, () -> service.set(2, "c-notanumber", true));
    }

    @Test
    void removingDeletesOnlyTheStudentsOwnCustomAction() {
        // Arrange
        when(custom.deleteOwned(7L, 1L)).thenReturn(1);
        when(custom.deleteOwned(7L, 2L)).thenReturn(0);

        // Act
        service.remove(1, "c-7");

        // Assert
        verify(custom).deleteOwned(7L, 1L);
        assertThrows(NoSuchElementException.class, () -> service.remove(2, "c-7"));
    }

    @Test
    void aFixtureActionCannotBeRemoved() {
        // Act and Assert
        assertThrows(NoSuchElementException.class, () -> service.remove(1, APPLY));
        verify(custom, never()).deleteOwned(anyLong(), anyLong());
    }
}
