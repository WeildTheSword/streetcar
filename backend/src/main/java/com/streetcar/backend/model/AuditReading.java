package com.streetcar.backend.model;

import com.fasterxml.jackson.annotation.JsonPropertyDescription;

import java.util.List;

/**
 * What Claude returns for an uploaded PDF: whether it is a Tulane academic record (a degree
 * audit or an unofficial transcript), every course on it, and, for a transcript, each term's
 * notes and printed totals.
 */
public record AuditReading(
        @JsonPropertyDescription("True only when the document is a Tulane degree audit or a Tulane "
                + "unofficial transcript.")
        boolean isAcademicRecord,
        @JsonPropertyDescription("Every course the document lists, in every term. Empty when it is neither.")
        List<AuditCourse> courses,
        @JsonPropertyDescription("For an unofficial transcript, one entry per term heading, in the order "
                + "printed. Empty for a degree audit.")
        List<TranscriptTerm> terms) {

    /** A reading with no transcript terms (a degree audit). */
    public AuditReading(boolean isAcademicRecord, List<AuditCourse> courses) {
        this(isAcademicRecord, courses, List.of());
    }
}
