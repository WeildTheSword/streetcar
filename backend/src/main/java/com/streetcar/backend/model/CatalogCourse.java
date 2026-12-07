package com.streetcar.backend.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/** A course in the term's full schedule, stored in "catalog_courses". Getter-only. */
@Entity
@Table(name = "catalog_courses")
public class CatalogCourse {
    @Id
    private long id;
    private String term;
    private String code;
    private String title;
    private Double credits;
    @Column(name = "credits_text")
    private String creditsText;
    private String description;

    /** For Hibernate only. */
    protected CatalogCourse() {}

    public CatalogCourse(long id, String term, String code, String title, Double credits,
                         String creditsText, String description) {
        this.id = id;
        this.term = term;
        this.code = code;
        this.title = title;
        this.credits = credits;
        this.creditsText = creditsText;
        this.description = description;
    }

    public long getId() { return id; }
    public String getTerm() { return term; }
    public String getCode() { return code; }
    public String getTitle() { return title; }
    public Double getCredits() { return credits; }
    public String getCreditsText() { return creditsText; }
    public String getDescription() { return description; }
}
