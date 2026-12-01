package com.streetcar.backend.service;

/** Supabase will not sign this account in until its email address is confirmed. */
public class EmailNotConfirmedException extends RuntimeException {
    public EmailNotConfirmedException() {
        super("Check your email and confirm your address, then sign in.");
    }
}
