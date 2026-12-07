package com.streetcar.backend.model;

import java.time.OffsetDateTime;

/**
 * The appointment under way that the caller is part of, as its huddle shows
 * it: the caller ({@code you}), the other person ({@code with}), and when it
 * started and ends.
 */
public record Huddle(long appointmentId, OffsetDateTime startsAt, OffsetDateTime endsAt, Person you, Person with) {

    /** One side of the appointment. {@code character} is null for someone who has not made one. */
    public record Person(long id, String name, String initials, String role, CharacterEntry character, boolean joined) {}
}
