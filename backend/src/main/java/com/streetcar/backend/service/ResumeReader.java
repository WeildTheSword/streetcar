package com.streetcar.backend.service;

import com.streetcar.backend.model.ResumeReading;

/** Turns the bytes of a resume PDF into its sections (Strategy, so the reader can be swapped). */
public interface ResumeReader {

    /** Reads the PDF. Never returns partial data: it returns the whole reading or throws a {@link DegreeAuditException}. */
    ResumeReading read(byte[] pdf);
}
