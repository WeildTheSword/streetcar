package com.streetcar.backend.model;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import jakarta.persistence.EmbeddedId;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;

import java.io.Serializable;
import java.time.OffsetDateTime;
import java.util.Objects;

/**
 * A row of "huddle_presence": one person in the huddle of one appointment,
 * since {@code joinedAt}. Getters only; joining saves a row and leaving deletes it.
 * The API returns {@link Huddle}, never this entity.
 */
@Entity
@Table(name = "huddle_presence")
public class HuddlePresence {
    @EmbeddedId
    private Key id;

    @Column(name = "joined_at", nullable = false)
    private OffsetDateTime joinedAt;

    /** For Hibernate only. */
    protected HuddlePresence() {}

    public HuddlePresence(Key id, OffsetDateTime joinedAt) {
        this.id = id;
        this.joinedAt = joinedAt;
    }

    public Key getId() { return id; }
    public OffsetDateTime getJoinedAt() { return joinedAt; }

    /** The primary key: which appointment, and who joined it. */
    @Embeddable
    public static class Key implements Serializable {
        @Column(name = "appointment_id", nullable = false)
        private Long appointmentId;

        @Column(name = "user_id", nullable = false)
        private Long userId;

        /** For Hibernate only. */
        protected Key() {}

        public Key(long appointmentId, long userId) {
            this.appointmentId = appointmentId;
            this.userId = userId;
        }

        public Long getAppointmentId() { return appointmentId; }
        public Long getUserId() { return userId; }

        @Override
        public boolean equals(Object other) {
            return other instanceof Key key
                    && Objects.equals(appointmentId, key.appointmentId)
                    && Objects.equals(userId, key.userId);
        }

        @Override
        public int hashCode() {
            return Objects.hash(appointmentId, userId);
        }
    }
}
