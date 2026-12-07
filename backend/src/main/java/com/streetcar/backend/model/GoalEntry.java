package com.streetcar.backend.model;

/** The role and the company a student is aiming for; the company is null until they choose one. */
public record GoalEntry(String targetRole, String targetCompany) {}
