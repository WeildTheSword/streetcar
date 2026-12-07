package com.streetcar.backend.model;

/**
 * Something the student has flagged as worrying them, shown to both sides. The tone is the colour the
 * advisor's card marks it with; a saved concern takes it from its place in the list, so a request may leave it out.
 */
public record Concern(String title, String detail, String tone) {}
