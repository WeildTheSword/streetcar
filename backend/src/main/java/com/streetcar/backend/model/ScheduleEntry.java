package com.streetcar.backend.model;

/**
 * A course or section on a student's schedule, as the phone sends it to save and
 * reads it back: the section's crn when it has one, else just the course.
 */
public record ScheduleEntry(String code, String title, Double credits, String instructor, String meeting,
                            String section, String crn, Rating rating) {}
