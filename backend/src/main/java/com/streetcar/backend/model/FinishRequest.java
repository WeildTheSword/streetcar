package com.streetcar.backend.model;

/**
 * The body of {@code POST /advisor/appointments/{id}/finish}: the session's tags (a comma list that replaces
 * the old ones when given), the advisor's private notes, and when to meet next, as ISO-8601 text, if at all.
 * The time stays text so a bad one is answered with the form's own message.
 */
public record FinishRequest(String tags, String notes, String nextStartsAt) {}
