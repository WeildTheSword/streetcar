package com.streetcar.backend.service;

/** Someone asked for an advisor account with an email that is not on the advisor list. */
public class AdvisorNotAllowedException extends RuntimeException {
    public AdvisorNotAllowedException() {
        super("Advisor accounts are only for emails the career center has added. "
                + "Sign up as a student, or ask the career center to add your email.");
    }
}
