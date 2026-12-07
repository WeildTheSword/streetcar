package com.streetcar.backend.service;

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
 * app's lists are kept as typed.
 */
@Service
public class OnboardingService {
    static final int MAX_LENGTH = 120;

    private final StudentOnboardingRepository answers;
    private final UserRepository users;
    private final Clock clock;

    public OnboardingService(StudentOnboardingRepository answers, UserRepository users, Clock clock) {
        this.answers = answers;
        this.users = users;
        this.clock = clock;
    }

    /** The saved answers, if the student has been through the first step. */
    @Transactional(readOnly = true)
    public Optional<OnboardingAnswers> find(long userId) {
        return answers.findById(userId).map(StudentOnboarding::answers);
    }

    /** Creates or replaces the student's answers, trimmed. */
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
        if (answers.replace(userId, clean.major(), clean.expectedGraduation(), clean.careerGoal(), clean.focus(), now) == 0) {
            answers.save(new StudentOnboarding(user, clean, now));
        }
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
