package com.streetcar.backend.service;

/**
 * A degree audit or transcript upload that cannot be turned into courses. The kind decides the
 * status the API answers with; the message names the record the student uploaded.
 */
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

    /** The same failure, its message naming {@code record}. */
    public DegreeAuditException about(AcademicRecord record) {
        return of(kind, record);
    }

    private static DegreeAuditException of(Kind kind, AcademicRecord record) {
        return new DegreeAuditException(kind, switch (kind) {
            case NOT_SET_UP -> "Reading " + record.plural() + " is not set up on this server.";
            case UNREADABLE -> "We could not read that " + record.shortNoun() + ". Please try again in a moment.";
            case NOT_AN_AUDIT -> record == AcademicRecord.RESUME
                    ? "That file does not look like a resume."
                    : "That file does not look like a Tulane " + record.noun() + ".";
            case TOO_LARGE -> "That file is too large. The limit is 10 MB.";
        });
    }

    /** No Anthropic key is set, so nothing can be read. Sent as 503. */
    public static DegreeAuditException notSetUp() {
        return of(Kind.NOT_SET_UP, AcademicRecord.DEGREE_AUDIT);
    }

    /** Claude refused, ran out of room, or could not be reached. Sent as 502. */
    public static DegreeAuditException unreadable() {
        return of(Kind.UNREADABLE, AcademicRecord.DEGREE_AUDIT);
    }

    /** The file was read but is not a Tulane degree audit or transcript. Sent as 422. */
    public static DegreeAuditException notAnAudit() {
        return of(Kind.NOT_AN_AUDIT, AcademicRecord.DEGREE_AUDIT);
    }

    /** The file is over the size limit. Sent as 413. */
    public static DegreeAuditException tooLarge() {
        return of(Kind.TOO_LARGE, AcademicRecord.DEGREE_AUDIT);
    }
}
