package com.streetcar.backend.model;

import com.fasterxml.jackson.annotation.JsonPropertyDescription;

import java.util.List;

/** One school, job, project or skills group on a resume: the card the page shows. */
public record ResumeEntryItem(
        @JsonPropertyDescription("Two or three capital letters standing for the organisation or project, "
                + "for example 'TU' for Tulane University.")
        String mark,
        @JsonPropertyDescription("The organisation or project name, exactly as written.")
        String heading,
        @JsonPropertyDescription("The role, degree or course line printed under the heading, exactly as "
                + "written. Empty when there is none.")
        String role,
        @JsonPropertyDescription("The city or place printed for the entry. Empty when there is none.")
        String place,
        @JsonPropertyDescription("The dates printed for the entry, exactly as written, with any dash kept. "
                + "Empty when there are none.")
        String dates,
        @JsonPropertyDescription("The entry's bullets in order.")
        List<ResumeBullet> bullets) {}
