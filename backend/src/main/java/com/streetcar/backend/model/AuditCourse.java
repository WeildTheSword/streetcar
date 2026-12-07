package com.streetcar.backend.model;

import com.fasterxml.jackson.annotation.JsonPropertyDescription;

/**
 * One course line of a degree audit or unofficial transcript, as Claude reads it and as the student
 * reviews and confirms it. The same shape is sent to the phone and sent back to save.
 */
public record AuditCourse(
        @JsonPropertyDescription("Subject and number as 'SUBJ 1234', for example 'ACCT 2010'.")
        String code,
        @JsonPropertyDescription("The course title exactly as the document lists it.")
        String title,
        @JsonPropertyDescription("The term the document lists for the course, for example 'Fall 2024'. "
                + "Empty only when the document gives none.")
        String term,
        @JsonPropertyDescription("The letter or marker grade as listed, for example 'A-' or 'P'. "
                + "Empty when the document lists none.")
        String grade,
        @JsonPropertyDescription("Credit hours as listed for the course.")
        double credits,
        @JsonPropertyDescription("COMPLETED, IN_PROGRESS (in progress: no grade yet, hours in parentheses on a "
                + "transcript's current term) or TRANSFER.")
        String status,
        @JsonPropertyDescription("Quality points as printed for the course (grade points times hours). "
                + "0 when the document prints none.")
        Double qualityPoints) {

    /** A course with no quality points (a degree audit's, or one sent to be saved, which need none). */
    public AuditCourse(String code, String title, String term, String grade, double credits, String status) {
        this(code, title, term, grade, credits, status, null);
    }
}
