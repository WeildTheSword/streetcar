package com.streetcar.backend.model;

import java.util.Map;
import java.util.UUID;

/**
 * What Supabase Auth answers a sign-up or sign-in with. There is no token when
 * the project wants the email confirmed first. The claims are Supabase's record
 * of the user, which holds the same email and user_metadata their tokens do.
 */
public record SupabaseSession(UUID userId, String accessToken, Map<String, Object> claims) {

    /** The token is a credential, so it stays out of anything that prints this. */
    @Override
    public String toString() {
        return "SupabaseSession[userId=" + userId + "]";
    }
}
