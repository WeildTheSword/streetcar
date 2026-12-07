package com.streetcar.backend.service;

/**
 * The kind of record a student uploads to have their past courses read. The reader reads
 * either; the kind only decides how every message to the student names the document.
 */
public enum AcademicRecord {
    /** The unofficial degree audit, uploaded from the Schedule tab ({@code POST /me/degree-audit}). */
    DEGREE_AUDIT("degree audit", "audit", "degree audits"),
    /** The unofficial transcript, uploaded during onboarding ({@code POST /me/transcript}). */
    TRANSCRIPT("unofficial transcript", "transcript", "transcripts"),
    /** A student's resume, uploaded to be shown on their resume page ({@code POST /me/resume/pdf}). */
    RESUME("resume", "resume", "resumes");

    private final String noun;
    private final String shortNoun;
    private final String plural;

    AcademicRecord(String noun, String shortNoun, String plural) {
        this.noun = noun;
        this.shortNoun = shortNoun;
        this.plural = plural;
    }

    /** "degree audit" or "unofficial transcript". */
    public String noun() {
        return noun;
    }

    /** "audit" or "transcript". */
    public String shortNoun() {
        return shortNoun;
    }

    /** "degree audits" or "transcripts". */
    public String plural() {
        return plural;
    }
}
