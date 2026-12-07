package com.streetcar.backend.model;

import java.util.List;

/**
 * What a recording became: the words heard and the concerns proposed from them. Neither is saved; the student
 * edits the proposal and saves it through PUT /me/concerns.
 */
public record VoiceConcerns(String transcript, List<Concern> concerns) {}
