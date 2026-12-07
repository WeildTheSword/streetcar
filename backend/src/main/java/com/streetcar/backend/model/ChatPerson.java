package com.streetcar.backend.model;

/**
 * Someone a person can chat with: their users id, name, role (STUDENT, ALUMNI
 * or ADVISOR), a line under the name (null if none) and their drawing (null if none).
 */
public record ChatPerson(long userId, String name, String role, String subtitle, CharacterEntry character) {}
