package com.streetcar.backend.service;

import com.streetcar.backend.model.GoalEntry;
import com.streetcar.backend.model.StudentGoal;
import com.streetcar.backend.model.User;
import com.streetcar.backend.repository.StudentGoalRepository;
import com.streetcar.backend.repository.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.OffsetDateTime;
import java.time.temporal.ChronoUnit;
import java.util.NoSuchElementException;
import java.util.Optional;

/** The role and company a student is aiming for, read and saved by the student. */
@Service
public class GoalService {
    private final StudentGoalRepository goals;
    private final UserRepository users;
    private final Clock clock;

    public GoalService(StudentGoalRepository goals, UserRepository users, Clock clock) {
        this.goals = goals;
        this.users = users;
        this.clock = clock;
    }

    /** The saved goal, if the student has chosen one. */
    @Transactional(readOnly = true)
    public Optional<GoalEntry> find(long userId) {
        return goals.findById(userId).map(goal -> new GoalEntry(goal.getTargetRole(), goal.getTargetCompany()));
    }

    /** Creates or replaces the student's goal. */
    @Transactional
    public GoalEntry save(long userId, GoalEntry request) {
        if (request == null) {
            throw new IllegalArgumentException("A target role is required.");
        }
        String role = required(request.targetRole(), "Target role");
        String company = required(request.targetCompany(), "Target company");
        User user = users.findById(userId).orElseThrow(() -> new NoSuchElementException("Account not found."));
        OffsetDateTime now = OffsetDateTime.now(clock).truncatedTo(ChronoUnit.MICROS);
        if (goals.replace(userId, role, company, now) == 0) {
            goals.save(new StudentGoal(user, role, company, now));
        }
        return new GoalEntry(role, company);
    }

    private static String required(String value, String field) {
        String trimmed = value == null ? "" : value.strip();
        if (trimmed.isEmpty()) {
            throw new IllegalArgumentException(field + " is required.");
        }
        if (trimmed.length() > 200) {
            throw new IllegalArgumentException(field + " must be 200 characters or fewer.");
        }
        return trimmed;
    }
}
