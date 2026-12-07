package com.streetcar.backend.config;

import com.streetcar.backend.service.DirectorySeeder;
import com.streetcar.backend.service.SupabaseAccountLinker;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.dao.DataAccessException;
import org.springframework.stereotype.Component;

/**
 * Seeds the directory once the app has started: alumni, students, their
 * conversations and applications. Then each of those people is given a
 * Supabase user with the shared seed password, so they can sign in
 * (SCRUM-181). The DEMO.md accounts are not seeded any more (SCRUM-160): the
 * real people sign up themselves.
 */
@Component
public class DemoAccountSeeder implements ApplicationRunner {
    private static final Logger log = LoggerFactory.getLogger(DemoAccountSeeder.class);

    private final DirectorySeeder directory;
    private final SupabaseAccountLinker linker;

    public DemoAccountSeeder(DirectorySeeder directory, SupabaseAccountLinker linker) {
        this.directory = directory;
        this.linker = linker;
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
        linker.linkAll();
    }
}
