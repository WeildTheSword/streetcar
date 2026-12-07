package com.streetcar.backend.model;

import com.fasterxml.jackson.annotation.JsonPropertyDescription;

/** One concern as Claude proposes it, before the server tidies it into a {@link Concern}. */
public record ConcernDraft(
        @JsonPropertyDescription("A short title in the student's own words, at most 60 characters, no final period.")
        String title,
        @JsonPropertyDescription("One or two plain sentences in the first person, at most 300 characters.")
        String detail) {}
