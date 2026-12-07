package com.streetcar.backend.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.OffsetDateTime;

/** An action a student added to their own week. Getters only; ticking goes through the repository. */
@Entity
@Table(name = "student_actions")
public class StudentAction {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(name = "title", nullable = false, length = 120)
    private String title;

    @Column(name = "detail", length = 300)
    private String detail;

    @Column(name = "due", length = 60)
    private String due;

    @Column(name = "done_at")
    private OffsetDateTime doneAt;

    @Column(name = "created_at", nullable = false)
    private OffsetDateTime createdAt;

    /** For Hibernate only. */
    protected StudentAction() {}

    public StudentAction(Long userId, String title, String detail, String due, OffsetDateTime createdAt) {
        this.userId = userId;
        this.title = title;
        this.detail = detail;
        this.due = due;
        this.createdAt = createdAt;
    }

    public Long getId() { return id; }
    public Long getUserId() { return userId; }
    public String getTitle() { return title; }
    public String getDetail() { return detail; }
    public String getDue() { return due; }
    public OffsetDateTime getDoneAt() { return doneAt; }
    public OffsetDateTime getCreatedAt() { return createdAt; }
}
