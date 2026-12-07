package com.streetcar.backend.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.OffsetDateTime;

/**
 * A student's resume as read from a PDF, kept as JSON text (the PDF itself is never stored). One row per
 * account, keyed by the account id; saving again replaces it. Getters only.
 */
@Entity
@Table(name = "student_resumes")
public class StudentResume {
    /** Longest JSON kept; the column is VARCHAR so H2 and PostgreSQL treat it alike. */
    public static final int MAX_DATA = 100_000;

    @Id
    @Column(name = "user_id")
    private Long userId;

    @Column(nullable = false, length = MAX_DATA)
    private String data;

    @Column(name = "file_name", nullable = false, length = 255)
    private String fileName;

    @Column(name = "updated_at", nullable = false)
    private OffsetDateTime updatedAt;

    /** For Hibernate only. */
    protected StudentResume() {}

    public StudentResume(Long userId, String data, String fileName, OffsetDateTime updatedAt) {
        this.userId = userId;
        this.data = data;
        this.fileName = fileName;
        this.updatedAt = updatedAt;
    }

    public Long getUserId() { return userId; }
    public String getData() { return data; }
    public String getFileName() { return fileName; }
    public OffsetDateTime getUpdatedAt() { return updatedAt; }
}
