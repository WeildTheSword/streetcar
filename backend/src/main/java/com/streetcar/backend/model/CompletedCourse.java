package com.streetcar.backend.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;

import java.time.OffsetDateTime;

/**
 * A row of "completed_courses": one course a student confirmed from their degree
 * audit. Many-to-one onto the student's users row. Getters only; a new audit
 * replaces the student's whole list. The API returns {@link CompletedCourseEntry}.
 */
@Entity
@Table(name = "completed_courses")
public class CompletedCourse {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id")
    private User user;

    @Column(nullable = false, length = 20)
    private String code;

    @Column(nullable = false, length = 200)
    private String title;

    @Column(nullable = false, length = 40)
    private String term;

    @Column(length = 10)
    private String grade;

    @Column(nullable = false)
    private double credits;

    /** COMPLETED, IN_PROGRESS or TRANSFER. */
    @Column(nullable = false, length = 20)
    private String status;

    /** Set by the database when the row is inserted, so Hibernate never writes it. */
    @Column(name = "created_at", insertable = false, updatable = false)
    private OffsetDateTime createdAt;

    /** For Hibernate only. */
    protected CompletedCourse() {}

    public CompletedCourse(User user, String code, String title, String term, String grade, double credits,
                           String status) {
        this.user = user;
        this.code = code;
        this.title = title;
        this.term = term;
        this.grade = grade;
        this.credits = credits;
        this.status = status;
    }

    public Long getId() { return id; }
    public User getUser() { return user; }
    public String getCode() { return code; }
    public String getTitle() { return title; }
    public String getTerm() { return term; }
    public String getGrade() { return grade; }
    public double getCredits() { return credits; }
    public String getStatus() { return status; }
    public OffsetDateTime getCreatedAt() { return createdAt; }
}
