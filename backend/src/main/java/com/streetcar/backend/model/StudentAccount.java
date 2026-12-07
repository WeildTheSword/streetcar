package com.streetcar.backend.model;

import java.util.List;

/**
 * A student account as an advisor sees it: who they are, every profile they
 * have submitted (newest first), their conversations, appointments and
 * applications, their resume, or null if they have not saved one, and the concerns
 * they have saved for advising (empty when none). hasResume is whether they have a
 * resume read from a PDF, the one GET /resumes/{id} opens.
 */
public record StudentAccount(long id, String name, String email, String classYear,
                             List<Submission> submissions, List<AlumniConversation> conversations,
                             List<AppointmentEntry> appointments, List<ApplicationEntry> applications,
                             ResumeEntry resume, boolean hasResume, List<Concern> concerns) {}
