package com.streetcar.backend.service;

/** Supabase Auth cannot be reached, is not answering sensibly, or its keys are not set. Sent as 503. */
public class SupabaseUnavailableException extends RuntimeException {
    public SupabaseUnavailableException() {
        super("Sign-in is unavailable right now. Please try again later.");
    }
}
