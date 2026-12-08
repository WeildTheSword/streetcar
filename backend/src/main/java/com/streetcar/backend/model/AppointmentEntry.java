package com.streetcar.backend.model;

import java.time.OffsetDateTime;
import java.util.List;

/**
 * One appointment on the advisor's board. {@code notes} are the advisor's private notes, and
 * {@code endedAt} is when the advisor finished the session; both are null until then.
 */
public record AppointmentEntry(long id, long studentId, String studentName, String initials,
                               OffsetDateTime startsAt, List<String> tags, String notes, OffsetDateTime endedAt) {

    /** What finishing a session answers: the finished session, and the next one when a time was given. */
    public record Finished(AppointmentEntry finished, AppointmentEntry next) {}
}
