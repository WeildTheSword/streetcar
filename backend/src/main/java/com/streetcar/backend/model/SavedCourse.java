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
 * A row of "saved_courses": one course or section on a student's schedule.
 * Getters only. The API returns {@link ScheduleEntry}, never this entity.
 */
@Entity
@Table(name = "saved_courses")
public class SavedCourse {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id")
    private User user;

    /** The crn when the entry is a section, else the course code. */
    @Column(name = "entry_key", nullable = false, length = 40)
    private String entryKey;

    @Column(nullable = false, length = 20)
    private String code;

    @Column(nullable = false, length = 200)
    private String title;

    private Double credits;

    @Column(length = 300)
    private String instructor;

    @Column(length = 200)
    private String meeting;

    @Column(length = 10)
    private String section;

    @Column(length = 20)
    private String crn;

    @Column(name = "rating_score")
    private Double ratingScore;

    @Column(name = "rating_count")
    private Integer ratingCount;

    @Column(name = "rating_difficulty")
    private Double ratingDifficulty;

    @Column(name = "rating_would_take_again")
    private Integer ratingWouldTakeAgain;

    @Column(name = "rating_url", length = 300)
    private String ratingUrl;

    @Column(name = "created_at", nullable = false)
    private OffsetDateTime createdAt;

    /** For Hibernate only. */
    protected SavedCourse() {}

    public SavedCourse(User user, String entryKey, ScheduleEntry entry, OffsetDateTime createdAt) {
        this.user = user;
        this.entryKey = entryKey;
        this.code = entry.code();
        this.title = entry.title();
        this.credits = entry.credits();
        this.instructor = entry.instructor();
        this.meeting = entry.meeting();
        this.section = entry.section();
        this.crn = entry.crn();
        Rating rating = entry.rating();
        if (rating != null) {
            this.ratingScore = rating.score();
            this.ratingCount = rating.count();
            this.ratingDifficulty = rating.difficulty();
            this.ratingWouldTakeAgain = rating.wouldTakeAgain();
            this.ratingUrl = rating.url();
        }
        this.createdAt = createdAt;
    }

    public Long getId() { return id; }
    public User getUser() { return user; }
    public String getEntryKey() { return entryKey; }
    public OffsetDateTime getCreatedAt() { return createdAt; }

    /** The entry as the API shows it. */
    public ScheduleEntry toEntry() {
        Rating rating = ratingScore == null ? null
                : new Rating(ratingScore, ratingCount, ratingDifficulty, ratingWouldTakeAgain, ratingUrl);
        return new ScheduleEntry(code, title, credits, instructor, meeting, section, crn, rating);
    }
}
