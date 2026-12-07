package com.streetcar.backend.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.MapsId;
import jakarta.persistence.OneToOne;
import jakarta.persistence.Table;

import java.time.OffsetDateTime;

/**
 * A student's goal: one-to-one with their users row, sharing its id. Getters
 * only; saving again replaces the row through StudentGoalRepository.replace.
 * The API returns {@link GoalEntry}. The company is null while the student
 * has a role from onboarding and has not chosen a company.
 */
@Entity
@Table(name = "student_goals")
public class StudentGoal {
    @Id
    @Column(name = "user_id")
    private Long userId;

    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @MapsId
    @JoinColumn(name = "user_id")
    private User user;

    @Column(name = "target_role", nullable = false, length = 200)
    private String targetRole;

    @Column(name = "target_company", length = 200)
    private String targetCompany;

    @Column(name = "updated_at", nullable = false)
    private OffsetDateTime updatedAt;

    /** For Hibernate only. */
    protected StudentGoal() {}

    public StudentGoal(User user, String targetRole, String targetCompany, OffsetDateTime updatedAt) {
        this.user = user;
        this.targetRole = targetRole;
        this.targetCompany = targetCompany;
        this.updatedAt = updatedAt;
    }

    public Long getUserId() { return userId; }
    public User getUser() { return user; }
    public String getTargetRole() { return targetRole; }
    public String getTargetCompany() { return targetCompany; }
    public OffsetDateTime getUpdatedAt() { return updatedAt; }
}
