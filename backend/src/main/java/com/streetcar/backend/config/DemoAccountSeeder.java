package com.streetcar.backend.config;

import com.streetcar.backend.service.DirectorySeeder;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.dao.DataAccessException;
import org.springframework.stereotype.Component;

/**
 * Seeds the directory once the app has started: alumni, students, their
 * conversations and applications. These people are profiles to browse, not
 * accounts: none of them can sign in (SCRUM-174). The DEMO.md accounts are not
 * seeded any more (SCRUM-160): the real people sign up themselves.
 */
@Component
public class DemoAccountSeeder implements ApplicationRunner {
    private static final Logger log = LoggerFactory.getLogger(DemoAccountSeeder.class);

    private final DirectorySeeder directory;

    public DemoAccountSeeder(DirectorySeeder directory) {
        this.directory = directory;
    }

    @Override
    public void run(ApplicationArguments args) {
        try {
            directory.ensureDirectory();
        } catch (DataAccessException failed) {
            // A local H2 file created before the ALUMNI role keeps its old role check.
            // The app still runs; deleting backend/data lets schema.sql recreate it.
            log.warn("Could not seed the alumni and appointments directory: {}", failed.getMostSpecificCause().getMessage());
        }
    }
}
