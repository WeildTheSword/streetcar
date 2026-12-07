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
 * StudentOnboardingRepository.replace. The career goal is not here: since
 * SCRUM-173 it is the student's goal (StudentGoal), and the table's
 * career_goal column is left unused. The API returns {@link OnboardingAnswers}.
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

    @Column(length = 120)
    private String focus;

    @Column(name = "updated_at", nullable = false)
    private OffsetDateTime updatedAt;

    /** For Hibernate only. */
    protected StudentOnboarding() {}

    public StudentOnboarding(User user, String major, String expectedGraduation, String focus, OffsetDateTime updatedAt) {
        this.user = user;
        this.major = major;
        this.expectedGraduation = expectedGraduation;
        this.focus = focus;
        this.updatedAt = updatedAt;
    }

    public Long getUserId() { return userId; }
    public User getUser() { return user; }
    public String getMajor() { return major; }
    public String getExpectedGraduation() { return expectedGraduation; }
    public String getFocus() { return focus; }
    public OffsetDateTime getUpdatedAt() { return updatedAt; }

    /** The answers, with the career goal that shows the student's goal. */
    public OnboardingAnswers answers(String careerGoal) {
        return new OnboardingAnswers(major, expectedGraduation, careerGoal, focus);
    }
}
