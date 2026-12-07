package com.streetcar.backend.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.IdClass;
import jakarta.persistence.Table;

import java.io.Serializable;
import java.time.OffsetDateTime;
import java.util.Objects;

/**
 * A student's own say on one of the fixture's weekly actions: done or explicitly not done, with
 * when. The fixture's value stands until a row exists. Getters only; saving the same key again
 * replaces the row.
 */
@Entity
@Table(name = "student_action_done")
@IdClass(StudentActionDone.Key.class)
public class StudentActionDone {
    @Id
    @Column(name = "user_id")
    private Long userId;

    @Id
    @Column(name = "action_key", length = 80)
    private String actionKey;

    @Column(name = "done", nullable = false)
    private boolean done;

    @Column(name = "done_at", nullable = false)
    private OffsetDateTime doneAt;

    /** For Hibernate only. */
    protected StudentActionDone() {}

    public StudentActionDone(Long userId, String actionKey, boolean done, OffsetDateTime doneAt) {
        this.userId = userId;
        this.actionKey = actionKey;
        this.done = done;
        this.doneAt = doneAt;
    }

    public Long getUserId() { return userId; }
    public String getActionKey() { return actionKey; }
    public boolean isDone() { return done; }
    public OffsetDateTime getDoneAt() { return doneAt; }

    /** The composite primary key. */
    public static class Key implements Serializable {
        private Long userId;
        private String actionKey;

        public Key() {}

        @Override
        public boolean equals(Object o) {
            return o instanceof Key k && Objects.equals(userId, k.userId) && Objects.equals(actionKey, k.actionKey);
        }

        @Override
        public int hashCode() {
            return Objects.hash(userId, actionKey);
        }
    }
}
