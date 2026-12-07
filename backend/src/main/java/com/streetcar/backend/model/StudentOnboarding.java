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
 * A student's onboarding answers: one-to-one with their users row, sharing its
 * id. Getters only; saving again replaces the row through
 * StudentOnboardingRepository.replace. The API returns {@link OnboardingAnswers}.
 */
@Entity
@Table(name = "student_onboarding")
public class StudentOnboarding {
    @Id
    @Column(name = "user_id")
    private Long userId;

    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @MapsId
    @JoinColumn(name = "user_id")
    private User user;

    @Column(nullable = false, length = 120)
    private String major;

    @Column(name = "expected_graduation", nullable = false, length = 120)
    private String expectedGraduation;

    @Column(name = "career_goal", nullable = false, length = 120)
    private String careerGoal;

    @Column(length = 120)
    private String focus;

    @Column(name = "updated_at", nullable = false)
    private OffsetDateTime updatedAt;

    /** For Hibernate only. */
    protected StudentOnboarding() {}

    public StudentOnboarding(User user, OnboardingAnswers answers, OffsetDateTime updatedAt) {
        this.user = user;
        this.major = answers.major();
        this.expectedGraduation = answers.expectedGraduation();
        this.careerGoal = answers.careerGoal();
        this.focus = answers.focus();
        this.updatedAt = updatedAt;
    }

    public Long getUserId() { return userId; }
    public User getUser() { return user; }
    public String getMajor() { return major; }
    public String getExpectedGraduation() { return expectedGraduation; }
    public String getCareerGoal() { return careerGoal; }
    public String getFocus() { return focus; }
    public OffsetDateTime getUpdatedAt() { return updatedAt; }

    public OnboardingAnswers answers() {
        return new OnboardingAnswers(major, expectedGraduation, careerGoal, focus);
    }
}
