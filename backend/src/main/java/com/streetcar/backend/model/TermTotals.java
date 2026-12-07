package com.streetcar.backend.model;

import com.fasterxml.jackson.annotation.JsonPropertyDescription;

/** A CURRENT or CUMULATIVE totals row at the end of a transcript term, as printed. */
public record TermTotals(
        @JsonPropertyDescription("True when the document prints this row for the term. When false, every "
                + "number here is 0.")
        boolean printed,
        @JsonPropertyDescription("EHRS: earned hours.")
        double earnedHours,
        @JsonPropertyDescription("QHRS: quality hours.")
        double qualityHours,
        @JsonPropertyDescription("QPTS: quality points.")
        double qualityPoints,
        @JsonPropertyDescription("GPA as printed, for example 3.075.")
        double gpa) {

    /** A row the document does not print. */
    public static final TermTotals NONE = new TermTotals(false, 0, 0, 0, 0);
}
