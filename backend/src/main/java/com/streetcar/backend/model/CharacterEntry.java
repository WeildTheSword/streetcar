package com.streetcar.backend.model;

/** The person a user made: a drawing from the street crowd and its skin and clothes colours (#rrggbb or null). */
public record CharacterEntry(Integer peepId, String skin, String clothes) {}
