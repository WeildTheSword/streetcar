package com.streetcar.backend.model;

/**
 * A saved past course. inCatalogue says whether the code is in the current
 * catalogue; past courses often are not, so it is a flag and never a reason to drop one.
 */
public record CompletedCourseEntry(String code, String title, String term, String grade, double credits,
                                   String status, boolean inCatalogue) {
}
