package com.streetcar.backend.model;

import java.util.UUID;

/**
 * A user as Supabase's admin API lists them. The streetcarUserId is the users
 * row this backend created them for, or null if it did not; it comes from
 * app_metadata, which only the service role can write.
 */
public record SupabaseUser(UUID id, String email, Long streetcarUserId) {}
