package com.streetcar.backend.model;

import java.util.List;

/**
 * The answer to a degree audit or transcript upload: the courses read, for the student to review,
 * and for a transcript each term's notes and printed totals (empty for a degree audit). Nothing is
 * saved yet.
 */
public record DegreeAuditResult(List<AuditCourse> courses, List<TranscriptTerm> terms) {
}
