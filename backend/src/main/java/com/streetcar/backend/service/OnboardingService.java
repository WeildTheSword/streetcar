package com.streetcar.backend.service;

import com.streetcar.backend.model.GoalEntry;
import com.streetcar.backend.model.OnboardingAnswers;
import com.streetcar.backend.model.StudentOnboarding;
import com.streetcar.backend.model.User;
import com.streetcar.backend.repository.StudentOnboardingRepository;
import com.streetcar.backend.repository.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.OffsetDateTime;
import java.time.temporal.ChronoUnit;
import java.util.NoSuchElementException;
import java.util.Optional;

/**
 * A student's onboarding answers (major, expected graduation, career goal and
 * an optional focus), read and saved by the student. Typed answers outside the
 * app's lists are kept as typed. The career goal is the student's goal on My
 * Path (SCRUM-173): saving sets the goal's role through GoalService, and
 * reading shows whatever the goal is now, so an edit on My Path is what the
 * form shows next time.
 */
@Service
public class OnboardingService {
    static final int MAX_LENGTH = 120;

    private final StudentOnboardingRepository answers;
    private final GoalService goals;
    private final UserRepository users;
    private final Clock clock;

    public OnboardingService(StudentOnboardingRepository answers, GoalService goals, UserRepository users, Clock clock) {
        this.answers = answers;
        this.goals = goals;
        this.users = users;
        this.clock = clock;
    }

    /**
     * The saved answers, if the student has been through the first step, with
     * the career goal read from their goal: "Still exploring" when they have none.
     */
    @Transactional(readOnly = true)
    public Optional<OnboardingAnswers> find(long userId) {
        return answers.findById(userId).map(row -> row.answers(
                CareerGoals.careerGoalFor(goals.find(userId).map(GoalEntry::targetRole).orElse(null))));
    }

    /**
     * Creates or replaces the student's answers, trimmed, and makes the career
     * goal their goal's role. "Still exploring" leaves the goal as it was.
     */
    @Transactional
    public OnboardingAnswers save(long userId, OnboardingAnswers request) {
        if (request == null) {
            throw new IllegalArgumentException("A major is required.");
        }
        OnboardingAnswers clean = new OnboardingAnswers(
                required(request.major(), "Major"),
                required(request.expectedGraduation(), "Expected graduation"),
                required(request.careerGoal(), "Career goal"),
                optional(request.focus(), "Focus"));
        User user = users.findById(userId).orElseThrow(() -> new NoSuchElementException("Account not found."));
        OffsetDateTime now = OffsetDateTime.now(clock).truncatedTo(ChronoUnit.MICROS);
        if (answers.replace(userId, clean.major(), clean.expectedGraduation(), clean.focus(), now) == 0) {
            answers.save(new StudentOnboarding(user, clean.major(), clean.expectedGraduation(), clean.focus(), now));
        }
        CareerGoals.roleFor(clean.careerGoal()).ifPresent(role -> goals.chooseRole(userId, role));
        return clean;
    }

    private static String required(String value, String field) {
        String trimmed = optional(value, field);
        if (trimmed == null) {
            throw new IllegalArgumentException(field + " is required.");
        }
        return trimmed;
    }

    /** The value trimmed, or null when it is missing or blank. */
    private static String optional(String value, String field) {
        String trimmed = value == null ? "" : value.strip();
        if (trimmed.length() > MAX_LENGTH) {
            throw new IllegalArgumentException(field + " must be " + MAX_LENGTH + " characters or fewer.");
        }
        return trimmed.isEmpty() ? null : trimmed;
    }
}
