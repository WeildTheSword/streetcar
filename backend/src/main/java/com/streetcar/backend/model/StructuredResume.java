package com.streetcar.backend.model;

import java.time.OffsetDateTime;
import java.util.List;

/** A student's resume as read from their PDF and saved: what the pages show. */
public record StructuredResume(
        ResumeHeader header,
        List<ResumeSection> sections,
        String fileName,
        OffsetDateTime updatedAt) {}
