package com.streetcar.backend.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/** One section of a catalogue course, stored in "catalog_sections". Getter-only. */
@Entity
@Table(name = "catalog_sections")
public class CatalogSection {
    @Id
    private long id;
    @Column(name = "course_id")
    private long courseId;
    private String crn;
    private String section;
    private String instructor;
    private String meeting;
    private String location;
    @Column(name = "rmp_score")
    private Double rmpScore;
    @Column(name = "rmp_count")
    private Integer rmpCount;
    @Column(name = "rmp_difficulty")
    private Double rmpDifficulty;
    @Column(name = "rmp_would_take_again")
    private Integer rmpWouldTakeAgain;
    @Column(name = "rmp_id")
    private Long rmpId;

    /** For Hibernate only. */
    protected CatalogSection() {}

    public CatalogSection(long id, long courseId, String crn, String section,
                          String instructor, String meeting, String location, Rating rating) {
        this.id = id;
        this.courseId = courseId;
        this.crn = crn;
        this.section = section;
        this.instructor = instructor;
        this.meeting = meeting;
        this.location = location;
        if (rating != null) {
            this.rmpScore = rating.score();
            this.rmpCount = rating.count();
            this.rmpDifficulty = rating.difficulty();
            this.rmpWouldTakeAgain = rating.wouldTakeAgain();
            this.rmpId = Long.valueOf(rating.url().substring(Rating.PROFILE_URL.length()));
        }
    }

    public long getId() { return id; }
    public long getCourseId() { return courseId; }
    public String getCrn() { return crn; }
    public String getSection() { return section; }
    public String getInstructor() { return instructor; }
    public String getMeeting() { return meeting; }
    public String getLocation() { return location; }

    /** The instructor's rating, or null when none was matched. */
    public Rating getRating() {
        return rmpScore == null || rmpId == null ? null
                : new Rating(rmpScore, rmpCount, rmpDifficulty, rmpWouldTakeAgain, Rating.PROFILE_URL + rmpId);
    }
}
