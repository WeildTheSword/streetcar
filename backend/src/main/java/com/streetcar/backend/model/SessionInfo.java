package com.streetcar.backend.model;

/** Who is signed in, for a frontend holding a token that does not say. */
public record SessionInfo(
        String role,
        String profileId,
        String displayName,
        String initials,
        String subtitle,
        boolean onboarded,
        boolean hasCharacter,
        String email) {}
