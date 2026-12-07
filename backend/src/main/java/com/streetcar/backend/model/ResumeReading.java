package com.streetcar.backend.model;

import com.fasterxml.jackson.annotation.JsonPropertyDescription;

import java.util.List;

/** What Claude returns for an uploaded resume PDF: whether it is a resume, its header and its sections. */
public record ResumeReading(
        @JsonPropertyDescription("True only when the document is a resume or CV.")
        boolean isResume,
        @JsonPropertyDescription("The name and contact line at the top of the resume.")
        ResumeHeader header,
        @JsonPropertyDescription("Every section of the resume, in the order the resume has them. Empty when "
                + "the document is not a resume.")
        List<ResumeSection> sections) {}
