package com.streetcar.backend.service;

import java.util.Locale;
import java.util.Map;
import java.util.Optional;

/**
 * Translates between the onboarding form's answer to "Where do you want to end
 * up?" (a field, such as "Investment Banking") and the target role of the
 * student's goal on My Path (a job, such as "Investment Banker"). Since
 * SCRUM-173 the goal is the only place that answer is kept. An answer that is
 * not in the form's list was typed by the student and is the role as typed.
 * "Still exploring" names no role. schema.sql carries the same table, to move
 * answers saved before SCRUM-173 into student_goals.
 */
public final class CareerGoals {
    /** The form's answer for a student who has not chosen a role. */
    public static final String STILL_EXPLORING = "Still exploring";

    /** The form's choices and the role each one means, as the apps list them. */
    static final Map<String, String> ROLES = Map.of(
            "Investment Banking", "Investment Banker",
            "Private Equity", "Private Equity Analyst",
            "Management Consulting", "Management Consultant",
            "Product Management", "Product Manager",
            "Software Engineering", "Software Engineer");

    private CareerGoals() {}

    /** The target role an onboarding answer means, or empty for "Still exploring" or a blank answer. */
    public static Optional<String> roleFor(String careerGoal) {
        String answer = careerGoal == null ? "" : careerGoal.strip();
        if (answer.isEmpty() || answer.equalsIgnoreCase(STILL_EXPLORING)) {
            return Optional.empty();
        }
        String key = answer.toLowerCase(Locale.ROOT);
        return Optional.of(ROLES.entrySet().stream()
                .filter(choice -> choice.getKey().toLowerCase(Locale.ROOT).equals(key))
                .map(Map.Entry::getValue)
                .findFirst()
                .orElse(answer));
    }

    /** The onboarding answer that shows a target role: its choice in the form's list, else the role itself. */
    public static String careerGoalFor(String targetRole) {
        if (targetRole == null || targetRole.isBlank()) {
            return STILL_EXPLORING;
        }
        return ROLES.entrySet().stream()
                .filter(choice -> choice.getValue().equalsIgnoreCase(targetRole.strip()))
                .map(Map.Entry::getKey)
                .findFirst()
                .orElse(targetRole.strip());
    }
}
