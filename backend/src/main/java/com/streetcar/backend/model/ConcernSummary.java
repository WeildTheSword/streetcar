package com.streetcar.backend.model;

import com.fasterxml.jackson.annotation.JsonPropertyDescription;

import java.util.List;

/** What Claude returns for a spoken transcript: the concerns in it, empty when it raises none. */
public record ConcernSummary(
        @JsonPropertyDescription("Between one and six concerns the student raised, in the order they raised them. "
                + "Empty when the transcript raises no concern.")
        List<ConcernDraft> concerns) {}
