package com.streetcar.backend.service;

import com.streetcar.backend.model.SupabaseUser;
import com.streetcar.backend.model.User;
import com.streetcar.backend.repository.UserRepository;
import com.streetcar.backend.service.DirectorySeedData.Alum;
import com.streetcar.backend.service.DirectorySeedData.SeedStudent;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataAccessException;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/**
 * Makes sure each seeded directory person ({@link DirectorySeedData}) can sign
 * in with their email and the shared seed password (SCRUM-181). At every start
 * it creates their Supabase user if there is none, or sets the email and resets
 * the password of the one there is, and stores its id on their users row.
 *
 * <p>Only those ten rows are touched, never one someone registered for
 * themselves. An existing Supabase user is taken over only if the service role
 * marked it as created for a users row (app_metadata, which nobody else can
 * write) and it has the person's email, or an alumnus's old @alumni.tulane.edu
 * one; a user who merely shares the email is left alone. Nothing it meets stops
 * the start, and it never logs the password or the key.
 */
@Service
public class SupabaseAccountLinker {
    private static final Logger log = LoggerFactory.getLogger(SupabaseAccountLinker.class);

    private final UserRepository users;
    private final SupabaseAuthClient supabase;

    public SupabaseAccountLinker(UserRepository users, SupabaseAuthClient supabase) {
        this.users = users;
        this.supabase = supabase;
    }

    /** Gives every seeded person a Supabase user with the seed password. */
    public void linkAll() {
        if (!supabase.canManageUsers()) {
            log.info("SUPABASE_SERVICE_ROLE_KEY is not set, so the seeded directory people cannot sign in.");
            return;
        }
        try {
            List<SupabaseUser> existing = supabase.listUsers();
            int linked = 0;
            for (SeededPerson seed : seededPeople()) {
                try {
                    if (link(seed, existing)) {
                        linked++;
                    }
                } catch (ConflictException | IllegalArgumentException | SupabaseUnavailableException
                         | DataAccessException failed) {
                    warnUnlinked(seed.name(), failed);
                }
            }
            log.info("{} seeded directory people can sign in with the seed password.", linked);
        } catch (RuntimeException failed) {
            warnUnlinked("the seeded directory people", failed);
        }
    }

    /** What {@link DirectorySeeder} writes. */
    private static List<SeededPerson> seededPeople() {
        List<SeededPerson> seeds = new ArrayList<>();
        for (Alum alum : DirectorySeedData.ALUMNI) {
            seeds.add(new SeededPerson(alum.email(), AccountRole.ALUMNI.name(), alum.name()));
        }
        for (SeedStudent student : DirectorySeedData.STUDENTS) {
            seeds.add(new SeededPerson(student.email(), AccountRole.STUDENT.name(), student.name()));
        }
        return seeds;
    }

    /** Returns whether this person can now sign in. */
    private boolean link(SeededPerson seed, List<SupabaseUser> existing) {
        Optional<User> found = users.findByEmail(seed.email());
        if (found.isEmpty()) {
            log.warn("Did not link {}: their users row is missing.", seed.name());
            return false;
        }
        User user = found.get();
        Optional<SupabaseUser> current = byId(existing, user.getSupabaseId());
        if (current.isPresent()) {
            // Linked already: by this backend if it marked the user, otherwise by signing up.
            if (!isMarked(current.get())) {
                log.warn("Did not link {}: their row belongs to a Supabase user who signed up themselves.", seed.name());
                return false;
            }
            return update(seed, user, current.get());
        }
        // No Supabase user yet, so only the details the seeder wrote say the row is the seeded one.
        if (!seed.role().equals(user.getRole()) || !seed.name().equals(user.getDisplayName())) {
            log.warn("Did not link {}: someone else's row already has their email.", seed.name());
            return false;
        }
        Optional<SupabaseUser> made = byEmail(existing, seed.email())
                .or(() -> byEmail(existing, oldAlumniEmail(seed)).filter(SupabaseAccountLinker::isMarked));
        if (made.isEmpty()) {
            UUID created = supabase.createUser(seed.email(), DirectorySeedData.PASSWORD, user.getId());
            users.linkToSupabase(user.getId(), created);
            return true;
        }
        if (!isMarked(made.get())) {
            log.warn("Did not link {}: Supabase has a user with their email that this backend did not create.",
                    seed.name());
            return false;
        }
        return update(seed, user, made.get());
    }

    private boolean update(SeededPerson seed, User user, SupabaseUser target) {
        supabase.updateUser(target.id(), seed.email(), DirectorySeedData.PASSWORD, user.getId());
        if (!target.id().equals(user.getSupabaseId())) {
            users.linkToSupabase(user.getId(), target.id());
        }
        return true;
    }

    /** Created by this backend's service role, for some users row. */
    private static boolean isMarked(SupabaseUser user) {
        return user.streetcarUserId() != null;
    }

    private static Optional<SupabaseUser> byEmail(List<SupabaseUser> existing, String email) {
        return email == null ? Optional.empty()
                : existing.stream().filter(user -> user.email().equalsIgnoreCase(email)).findFirst();
    }

    /** Where an alumnus was seeded before SCRUM-181, or null for a student. */
    private static String oldAlumniEmail(SeededPerson seed) {
        return AccountRole.ALUMNI.name().equals(seed.role())
                ? seed.email().replace("@tulane.edu", "@alumni.tulane.edu") : null;
    }

    private static Optional<SupabaseUser> byId(List<SupabaseUser> existing, UUID id) {
        return id == null ? Optional.empty() : existing.stream().filter(user -> id.equals(user.id())).findFirst();
    }

    private static void warnUnlinked(String who, RuntimeException failed) {
        // Only the kind of failure: the message could quote the email.
        log.warn("Could not link {} to Supabase: {}", who, failed.getClass().getSimpleName());
    }

    private record SeededPerson(String email, String role, String name) {}
}
