package com.streetcar.backend.model;

import com.fasterxml.jackson.annotation.JsonPropertyDescription;

/** A "Transfer Credit Applied to" note inside a transcript term. */
public record TransferCredit(
        @JsonPropertyDescription("The institution the credit came from, as printed.")
        String institution,
        @JsonPropertyDescription("The transfer hours applied, as printed (the TRANSFER CREDIT TOTAL when given).")
        double hours) {
}
