package com.streetcar.backend.service;

import com.streetcar.backend.model.GoalEntry;
import com.streetcar.backend.model.StudentGoal;
import com.streetcar.backend.model.User;
import com.streetcar.backend.repository.StudentGoalRepository;
import com.streetcar.backend.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.test.util.ReflectionTestUtils;

import java.time.Clock;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.util.List;
import java.util.NoSuchElementException;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class GoalServiceTest {
    private static final Clock CLOCK = Clock.fixed(Instant.parse("2026-12-06T15:00:00Z"), ZoneId.of("America/Chicago"));
    private static final OffsetDateTime NOW = OffsetDateTime.now(CLOCK);

    private StudentGoalRepository goals;
    private UserRepository users;
    private GoalService service;
    private User morgan;

    @BeforeEach
    void setUp() {
        goals = mock(StudentGoalRepository.class);
        users = mock(UserRepository.class);
        service = new GoalService(goals, users, CLOCK);
        morgan = new User("morgan@tulane.edu", "not-a-real-hash", "STUDENT", "Morgan A. Thibodaux");
        ReflectionTestUtils.setField(morgan, "id", 5L);
    }

    @Test
    void findIsEmptyBeforeTheStudentChooses() {
        // Arrange
        when(goals.findById(5L)).thenReturn(Optional.empty());

        // Act and Assert
        assertTrue(service.find(5).isEmpty());
    }

    @Test
    void findReturnsTheSavedGoal() {
        // Arrange
        when(goals.findById(5L)).thenReturn(Optional.of(new StudentGoal(morgan, "Equity Research", "Evercore", NOW)));

        // Act
        Optional<GoalEntry> goal = service.find(5);

        // Assert
        assertEquals(Optional.of(new GoalEntry("Equity Research", "Evercore")), goal);
    }

    @Test
    void theFirstSaveInsertsARowTrimmed() {
        // Arrange
        when(users.findById(5L)).thenReturn(Optional.of(morgan));
        when(goals.replace(5L, "Equity Research", "Evercore", NOW)).thenReturn(0);
        ArgumentCaptor<StudentGoal> stored = ArgumentCaptor.forClass(StudentGoal.class);

        // Act
        GoalEntry goal = service.save(5, new GoalEntry("  Equity Research ", " Evercore"));

        // Assert
        assertEquals(new GoalEntry("Equity Research", "Evercore"), goal);
        verify(goals).save(stored.capture());
        assertEquals(morgan, stored.getValue().getUser());
        assertEquals("Evercore", stored.getValue().getTargetCompany());
    }

    @Test
    void aLaterSaveReplacesTheRowInsteadOfInsertingAnother() {
        // Arrange
        when(users.findById(5L)).thenReturn(Optional.of(morgan));
        when(goals.replace(5L, "Investment Banking Analyst", "Moelis", NOW)).thenReturn(1);

        // Act
        service.save(5, new GoalEntry("Investment Banking Analyst", "Moelis"));

        // Assert
        verify(goals, never()).save(any());
    }

    @Test
    void saveRefusesAMissingOrOverlongField() {
        // Arrange
        List<GoalEntry> invalid = List.of(
                new GoalEntry(null, "Evercore"),
                new GoalEntry("  ", "Evercore"),
                new GoalEntry("Analyst", null),
                new GoalEntry("Analyst", " "),
                new GoalEntry("x".repeat(201), "Evercore"),
                new GoalEntry("Analyst", "x".repeat(201)));

        // Act and Assert
        for (GoalEntry bad : invalid) {
            assertThrows(IllegalArgumentException.class, () -> service.save(5, bad));
        }
        assertThrows(IllegalArgumentException.class, () -> service.save(5, null));
        verify(goals, never()).save(any());
    }

    @Test
    void saveForAMissingAccountIsNotFound() {
        // Arrange
        when(users.findById(5L)).thenReturn(Optional.empty());

        // Act and Assert
        assertThrows(NoSuchElementException.class, () -> service.save(5, new GoalEntry("Analyst", "Evercore")));
    }

    @Test
    void chooseRoleKeepsTheCompanyTheStudentChose() {
        // Arrange
        when(goals.findById(5L)).thenReturn(Optional.of(new StudentGoal(morgan, "Investment Banker", "Evercore", NOW)));

        // Act
        GoalEntry goal = service.chooseRole(5, " Software Engineer ");

        // Assert
        assertEquals(new GoalEntry("Software Engineer", "Evercore"), goal);
        verify(goals).replace(5L, "Software Engineer", "Evercore", NOW);
        verify(goals, never()).save(any());
    }

    @Test
    void chooseRoleWithoutAGoalSavesTheRoleWithNoCompany() {
        // Arrange
        when(goals.findById(5L)).thenReturn(Optional.empty());
        when(users.findById(5L)).thenReturn(Optional.of(morgan));
        ArgumentCaptor<StudentGoal> stored = ArgumentCaptor.forClass(StudentGoal.class);

        // Act
        GoalEntry goal = service.chooseRole(5, "Product Manager");

        // Assert
        assertEquals(new GoalEntry("Product Manager", null), goal);
        verify(goals).save(stored.capture());
        assertEquals("Product Manager", stored.getValue().getTargetRole());
        assertNull(stored.getValue().getTargetCompany());
        assertEquals(NOW, stored.getValue().getUpdatedAt());
    }

    @Test
    void chooseRoleRefusesABlankRoleAndAMissingAccount() {
        // Arrange
        when(goals.findById(5L)).thenReturn(Optional.empty());
        when(users.findById(5L)).thenReturn(Optional.empty());

        // Act and Assert
        assertThrows(IllegalArgumentException.class, () -> service.chooseRole(5, " "));
        assertThrows(NoSuchElementException.class, () -> service.chooseRole(5, "Analyst"));
        verify(goals, never()).save(any());
        verify(goals, never()).replace(anyLong(), any(), any(), any());
    }
}
