package com.streetcar.backend.model;

/**
 * Another student who has a section saved, as the student's Courses and Schedule
 * tabs show them: first name and last initial ("Sam R."), initials, and their
 * character, or null when they have not made one. Never an email.
 */
public record Classmate(String name, String initials, CharacterEntry character) {}
