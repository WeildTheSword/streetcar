package com.streetcar.backend.model;

import com.fasterxml.jackson.annotation.JsonPropertyDescription;

/** The top of a resume: the person's name and their contact line. */
public record ResumeHeader(
        @JsonPropertyDescription("The person's name exactly as written at the top of the resume.")
        String name,
        @JsonPropertyDescription("The contact line (phone, email, links, city) exactly as written, on one line.")
        String contactLine) {}
