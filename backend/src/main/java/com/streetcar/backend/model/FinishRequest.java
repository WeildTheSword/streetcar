package com.streetcar.backend.model;

/**
 * The body of {@code POST /advisor/appointments/{id}/finish}: the session's tags (a comma list that replaces
 * the old ones when given), the advisor's private notes, when to meet next, as ISO-8601 text, if at all, and
 * the next session's tags (a comma list; null or blank books it untagged). The time stays text so a bad one
 * is answered with the form's own message.
 */
public record FinishRequest(String tags, String notes, String nextStartsAt, String nextTags) {
    /** A wrap-up without tags for the next session, as the body was before {@code nextTags}. */
    public FinishRequest(String tags, String notes, String nextStartsAt) {
        this(tags, notes, nextStartsAt, null);
    }
}
