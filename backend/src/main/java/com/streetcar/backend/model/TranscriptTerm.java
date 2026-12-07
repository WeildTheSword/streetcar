package com.streetcar.backend.model;

import java.util.List;

/**
 * The registrar's notes on one term of the student's record, beside the courses in
 * {@link TranscriptEntry}: whether the term made the Dean's List, a program the student was
 * admitted to or revised into, transfer credit applied to the term, and the date the student
 * withdrew from it. Every note but the term is optional: {@code program} and {@code withdrawnOn}
 * may be null and {@code transferCredits} empty.
 */
public record TranscriptTerm(
        String term,
        boolean deansList,
        Program program,
        List<TransferCredit> transferCredits,
        String withdrawnOn) {

    public TranscriptTerm {
        transferCredits = transferCredits == null ? List.of() : List.copyOf(transferCredits);
    }

    /** A program change on the record: "Admitted" or "Revised", with the school and the degree. */
    public record Program(String change, String school, String degree) {}

    /** Hours of transfer credit from one institution, applied to the term. */
    public record TransferCredit(String institution, double hours) {}
}
