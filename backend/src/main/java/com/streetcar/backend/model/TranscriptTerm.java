package com.streetcar.backend.model;

import com.fasterxml.jackson.annotation.JsonPropertyDescription;

import java.util.List;

/**
 * One term of an unofficial transcript: its notes and its printed totals. The term's courses are in
 * {@link AuditReading#courses()}, under the same term name. In the API's answer, a note or a totals
 * row the transcript does not print is null.
 */
public record TranscriptTerm(
        @JsonPropertyDescription("The term heading exactly as printed, for example '2023 Fall'. The same text "
                + "as the term of this term's courses.")
        String term,
        @JsonPropertyDescription("True when the term is marked DEAN'S LIST.")
        boolean deansList,
        @JsonPropertyDescription("The ADMITTED PROGRAM or REVISED PROGRAM note (school and degree) in one line, "
                + "or an empty string when the term has none.")
        String program,
        @JsonPropertyDescription("The date of a WITHDRAWN note as printed (mm/dd/yyyy), or an empty string.")
        String withdrawnOn,
        @JsonPropertyDescription("Each 'Transfer Credit Applied to' note in the term. Empty when none.")
        List<TransferCredit> transferCredits,
        @JsonPropertyDescription("The term's CURRENT row. Not printed for a term still in progress.")
        TermTotals current,
        @JsonPropertyDescription("The term's CUMULATIVE row.")
        TermTotals cumulative) {
}
