package com.streetcar.backend.model;

import java.util.List;

/** The answer to an audit upload: the courses read, for the student to review. Nothing is saved yet. */
public record DegreeAuditResult(List<AuditCourse> courses) {
}
