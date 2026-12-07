package com.streetcar.backend.model;

/**
 * One student who has a section saved, as SavedCourseRepository.findClassmates reads it:
 * the entry key, their display name, and their character's drawing and colours
 * (peepId null when they have not made one). Never sent to the API as it is.
 */
public record ClassmateRow(String entryKey, String displayName, Integer peepId, String skin, String clothes) {}
