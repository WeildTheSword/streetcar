package com.streetcar.backend.model;

import com.fasterxml.jackson.annotation.JsonPropertyDescription;

/**
 * One course line of a degree audit, as Claude reads it and as the student
 * reviews and confirms it. The same shape is sent to the phone and sent back to save.
 */
public record AuditCourse(
        @JsonPropertyDescription("Subject and number as 'SUBJ 1234', for example 'ACCT 2010'.")
        String code,
        @JsonPropertyDescription("The course title exactly as the audit lists it.")
        String title,
        @JsonPropertyDescription("The term the audit lists for the course, for example 'Fall 2024'. "
                + "Empty only when the audit gives none.")
        String term,
        @JsonPropertyDescription("The letter or marker grade as listed, for example 'A-' or 'P'. "
                + "Empty when the audit lists none.")
        String grade,
        @JsonPropertyDescription("Credit hours as listed.")
        double credits,
        @JsonPropertyDescription("COMPLETED, IN_PROGRESS or TRANSFER.")
        String status) {
}
