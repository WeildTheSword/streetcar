package com.streetcar.backend.model;

/**
 * What a student answered on the first onboarding step. focus is optional and
 * null when they left it blank; the rest are required. careerGoal is not kept
 * apart: it sets the role of the student's goal, and reads back from it
 * (CareerGoals).
 */
public record OnboardingAnswers(String major, String expectedGraduation, String careerGoal, String focus) {}
