package com.streetcar.backend.service;

import com.streetcar.backend.model.GoalEntry;
import com.streetcar.backend.model.OnboardingAnswers;
import com.streetcar.backend.model.StudentOnboarding;
import com.streetcar.backend.model.User;
import com.streetcar.backend.repository.StudentOnboardingRepository;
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

class OnboardingServiceTest {
    private static final Clock CLOCK = Clock.fixed(Instant.parse("2026-12-06T15:00:00Z"), ZoneId.of("America/Chicago"));
    private static final OffsetDateTime NOW = OffsetDateTime.now(CLOCK);
    private static final OnboardingAnswers MORGANS =
            new OnboardingAnswers("Finance", "May 2027", "Investment Banking", "NYC only");

    private StudentOnboardingRepository answers;
    private GoalService goals;
    private UserRepository users;
    private OnboardingService service;
    private User morgan;

    @BeforeEach
    void setUp() {
        answers = mock(StudentOnboardingRepository.class);
        goals = mock(GoalService.class);
        users = mock(UserRepository.class);
        service = new OnboardingService(answers, goals, users, CLOCK);
        morgan = new User("morgan@tulane.edu", "not-a-real-hash", "STUDENT", "Morgan A. Thibodaux");
        ReflectionTestUtils.setField(morgan, "id", 5L);
    }

    @Test
    void findIsEmptyBeforeTheFirstStep() {
        // Arrange
        when(answers.findById(5L)).thenReturn(Optional.empty());

        // Act
        Optional<OnboardingAnswers> found = service.find(5);

        // Assert
        assertTrue(found.isEmpty());
    }

    @Test
    void findReturnsTheSavedAnswersWithTheGoalsRoleAsTheCareerGoal() {
        // Arrange
        when(answers.findById(5L)).thenReturn(Optional.of(onboarded()));
        when(goals.find(5L)).thenReturn(Optional.of(new GoalEntry("Investment Banker", "Evercore")));

        // Act
        Optional<OnboardingAnswers> found = service.find(5);

        // Assert
        assertEquals(Optional.of(MORGANS), found);
    }

    @Test
    void findShowsARoleChangedOnMyPath() {
        // Arrange: onboarding said Investment Banking, then My Path changed the role
        when(answers.findById(5L)).thenReturn(Optional.of(onboarded()));
        when(goals.find(5L)).thenReturn(Optional.of(new GoalEntry("M&A Consultant", "Evercore")));

        // Act
        Optional<OnboardingAnswers> found = service.find(5);

        // Assert
        assertEquals("M&A Consultant", found.orElseThrow().careerGoal());
    }

    @Test
    void findIsStillExploringWithoutAGoal() {
        // Arrange
        when(answers.findById(5L)).thenReturn(Optional.of(onboarded()));
        when(goals.find(5L)).thenReturn(Optional.empty());

        // Act
        Optional<OnboardingAnswers> found = service.find(5);

        // Assert
        assertEquals("Still exploring", found.orElseThrow().careerGoal());
        assertEquals("Finance", found.orElseThrow().major());
    }

    @Test
    void saveMakesTheCareerGoalTheGoalsRole() {
        // Arrange
        when(users.findById(5L)).thenReturn(Optional.of(morgan));

        // Act
        service.save(5, new OnboardingAnswers("Finance", "May 2027", "Software Engineering", null));

        // Assert
        verify(goals).chooseRole(5L, "Software Engineer");
    }

    @Test
    void saveKeepsATypedCareerGoalAsTheRole() {
        // Arrange
        when(users.findById(5L)).thenReturn(Optional.of(morgan));

        // Act
        service.save(5, new OnboardingAnswers("Finance", "May 2027", " Museum curator ", null));

        // Assert
        verify(goals).chooseRole(5L, "Museum curator");
    }

    @Test
    void stillExploringLeavesTheGoalAsItWas() {
        // Arrange
        when(users.findById(5L)).thenReturn(Optional.of(morgan));

        // Act
        OnboardingAnswers saved = service.save(5, new OnboardingAnswers("Finance", "May 2027", "Still exploring", null));

        // Assert
        assertEquals("Still exploring", saved.careerGoal());
        verify(goals, never()).chooseRole(anyLong(), any());
    }

    @Test
    void theFirstSaveInsertsARowTrimmed() {
        // Arrange
        when(users.findById(5L)).thenReturn(Optional.of(morgan));
        when(answers.replace(5L, "Finance", "May 2027", "NYC only", NOW)).thenReturn(0);
        ArgumentCaptor<StudentOnboarding> stored = ArgumentCaptor.forClass(StudentOnboarding.class);

        // Act
        OnboardingAnswers saved = service.save(5,
                new OnboardingAnswers(" Finance ", "May 2027  ", "  Investment Banking", " NYC only "));

        // Assert
        assertEquals(MORGANS, saved);
        verify(answers).save(stored.capture());
        assertEquals(morgan, stored.getValue().getUser());
        assertEquals("May 2027", stored.getValue().getExpectedGraduation());
        assertEquals(NOW, stored.getValue().getUpdatedAt());
        verify(goals).chooseRole(5L, "Investment Banker");
    }

    @Test
    void aLaterSaveReplacesTheRowInsteadOfInsertingAnother() {
        // Arrange
        when(users.findById(5L)).thenReturn(Optional.of(morgan));
        when(answers.replace(5L, "Finance", "May 2027", "NYC only", NOW)).thenReturn(1);

        // Act
        service.save(5, MORGANS);

        // Assert
        verify(answers, never()).save(any());
    }

    @Test
    void typedAnswersOutsideTheListsAreKeptAndABlankFocusIsNull() {
        // Arrange
        when(users.findById(5L)).thenReturn(Optional.of(morgan));

        // Act
        OnboardingAnswers saved = service.save(5,
                new OnboardingAnswers("Linguistics", "Summer 2029", "Museum curator", "   "));

        // Assert
        assertEquals(new OnboardingAnswers("Linguistics", "Summer 2029", "Museum curator", null), saved);
        verify(answers).replace(5L, "Linguistics", "Summer 2029", null, NOW);
        assertNull(saved.focus());
    }

    @Test
    void aFocusOfExactlyTheLimitIsKept() {
        // Arrange
        when(users.findById(5L)).thenReturn(Optional.of(morgan));
        String longest = "x".repeat(OnboardingService.MAX_LENGTH);

        // Act
        OnboardingAnswers saved = service.save(5, new OnboardingAnswers("Finance", "May 2027", "Investment Banking", longest));

        // Assert
        assertEquals(longest, saved.focus());
    }

    @Test
    void saveRefusesAMissingOrOverlongField() {
        // Arrange
        String tooLong = "x".repeat(OnboardingService.MAX_LENGTH + 1);
        List<OnboardingAnswers> invalid = List.of(
                new OnboardingAnswers(null, "May 2027", "Investment Banking", null),
                new OnboardingAnswers("  ", "May 2027", "Investment Banking", null),
                new OnboardingAnswers("Finance", null, "Investment Banking", null),
                new OnboardingAnswers("Finance", "May 2027", " ", null),
                new OnboardingAnswers(tooLong, "May 2027", "Investment Banking", null),
                new OnboardingAnswers("Finance", tooLong, "Investment Banking", null),
                new OnboardingAnswers("Finance", "May 2027", tooLong, null),
                new OnboardingAnswers("Finance", "May 2027", "Investment Banking", tooLong));

        // Act and Assert
        for (OnboardingAnswers bad : invalid) {
            assertThrows(IllegalArgumentException.class, () -> service.save(5, bad));
        }
        assertThrows(IllegalArgumentException.class, () -> service.save(5, null));
        verify(answers, never()).save(any());
        verify(answers, never()).replace(anyLong(), any(), any(), any(), any());
        verify(goals, never()).chooseRole(anyLong(), any());
    }

    @Test
    void saveForAMissingAccountIsNotFound() {
        // Arrange
        when(users.findById(5L)).thenReturn(Optional.empty());

        // Act and Assert
        assertThrows(NoSuchElementException.class, () -> service.save(5, MORGANS));
        verify(goals, never()).chooseRole(anyLong(), any());
    }

    private StudentOnboarding onboarded() {
        return new StudentOnboarding(morgan, "Finance", "May 2027", "NYC only", NOW);
    }
}
