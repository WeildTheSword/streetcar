package com.streetcar.backend.model;

import java.util.List;

/** What GET /catalog returns for one course: the course, its sections, and the best rating among them (null if none). */
public record CatalogCourseView(String code, String title, Double credits, String creditsText,
                                String description, String term, Rating rating, List<SectionView> sections) {

    /** One section as the API shows it. */
    public record SectionView(String crn, String section, String instructor, String meeting,
                              String location, Rating rating) {}
}
