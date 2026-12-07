package com.streetcar.backend.model;

import com.fasterxml.jackson.annotation.JsonPropertyDescription;

import java.util.List;

/** What Claude returns for an uploaded PDF: whether it is a degree audit, and the courses on it. */
public record AuditReading(
        @JsonPropertyDescription("True only when the document is a Tulane degree audit.")
        boolean isDegreeAudit,
        @JsonPropertyDescription("Every course the audit lists. Empty when it is not a degree audit.")
        List<AuditCourse> courses) {
}
