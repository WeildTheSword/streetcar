package com.streetcar.backend.service;

import com.streetcar.backend.model.AuditReading;

/** Turns the bytes of a degree audit PDF into the courses listed on it (Strategy, so the reader can be swapped). */
public interface DegreeAuditReader {

    /**
     * Reads the PDF. Never returns partial data: it either returns the whole reading
     * or throws a {@link DegreeAuditException}.
     */
    AuditReading read(byte[] pdf);
}
