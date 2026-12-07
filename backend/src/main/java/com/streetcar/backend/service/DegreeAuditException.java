package com.streetcar.backend.service;

/** A degree audit upload that cannot be turned into courses. The kind decides the status the API answers with. */
public class DegreeAuditException extends RuntimeException {
    public enum Kind { NOT_SET_UP, UNREADABLE, NOT_AN_AUDIT, TOO_LARGE }

    private final Kind kind;

    private DegreeAuditException(Kind kind, String message) {
        super(message);
        this.kind = kind;
    }

    public Kind kind() {
        return kind;
    }

    /** No Anthropic key is set, so nothing can be read. Sent as 503. */
    public static DegreeAuditException notSetUp() {
        return new DegreeAuditException(Kind.NOT_SET_UP, "Reading degree audits is not set up on this server.");
    }

    /** Claude refused, ran out of room, or could not be reached. Sent as 502. */
    public static DegreeAuditException unreadable() {
        return new DegreeAuditException(Kind.UNREADABLE,
                "We could not read that audit. Please try again in a moment.");
    }

    /** The file was read but is not a Tulane degree audit. Sent as 422. */
    public static DegreeAuditException notAnAudit() {
        return new DegreeAuditException(Kind.NOT_AN_AUDIT, "That file does not look like a Tulane degree audit.");
    }

    /** The file is over the size limit. Sent as 413. */
    public static DegreeAuditException tooLarge() {
        return new DegreeAuditException(Kind.TOO_LARGE, "That file is too large. The limit is 10 MB.");
    }
}
