package com.streetcar.backend.service;

import com.streetcar.backend.model.ResumeBullet;
import com.streetcar.backend.model.ResumeEntryItem;
import com.streetcar.backend.model.ResumeHeader;
import com.streetcar.backend.model.ResumeReading;
import com.streetcar.backend.model.ResumeSection;

import java.util.List;

/** An invented resume reading shared by the resume tests. */
public final class ClaudeResumeReaderFixtures {
    public static final ResumeReading READING = new ResumeReading(true,
            new ResumeHeader("Sample Student", "555.010.0100 · sample@example.edu"),
            List.of(new ResumeSection("Experience", List.of(new ResumeEntryItem("SB", "Sample Bank",
                    "Analyst Intern", "New Orleans, LA", "Jun 2026 – Aug 2026",
                    List.of(new ResumeBullet("Built a model", " that saved time.")))))));

    private ClaudeResumeReaderFixtures() {}
}
