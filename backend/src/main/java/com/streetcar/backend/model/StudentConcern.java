package com.streetcar.backend.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/**
 * A row of "student_concerns": one thing a student has on their mind, at its place in their list.
 * Getters only. The API returns {@link Concern}, never this entity.
 */
@Entity
@Table(name = "student_concerns")
public class StudentConcern {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(nullable = false)
    private int position;

    @Column(nullable = false, length = 60)
    private String title;

    @Column(nullable = false, length = 300)
    private String detail;

    /** For Hibernate only. */
    protected StudentConcern() {}

    public StudentConcern(long userId, int position, String title, String detail) {
        this.userId = userId;
        this.position = position;
        this.title = title;
        this.detail = detail;
    }

    public Long getId() { return id; }
    public Long getUserId() { return userId; }
    public int getPosition() { return position; }
    public String getTitle() { return title; }
    public String getDetail() { return detail; }
}
