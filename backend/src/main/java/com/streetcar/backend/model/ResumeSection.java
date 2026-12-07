package com.streetcar.backend.model;

import com.fasterxml.jackson.annotation.JsonPropertyDescription;

import java.util.List;

/** One titled section of a resume, such as Education or Experience. */
public record ResumeSection(
        @JsonPropertyDescription("The section heading exactly as the resume words it, for example 'Experience'.")
        String title,
        @JsonPropertyDescription("The section's entries in the order the resume lists them.")
        List<ResumeEntryItem> entries) {}
