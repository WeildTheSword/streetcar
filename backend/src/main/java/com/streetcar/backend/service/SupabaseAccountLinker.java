package com.streetcar.backend.service;

import com.streetcar.backend.model.DemoUser;
import com.streetcar.backend.model.SupabaseUser;
import com.streetcar.backend.model.User;
import com.streetcar.backend.repository.UserRepository;
import com.streetcar.backend.service.DirectorySeedData.Alum;
import com.streetcar.backend.service.DirectorySeedData.SeedStudent;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataAccessException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.util.function.SingletonSupplier;

import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import java.util.function.Supplier;

/**
 * Gives every account the app seeded itself a Supabase user to sign in as, with
 * the same password, and then clears the hash. It runs at each start and only
 * touches rows not yet linked. Nothing it meets stops the start.
 *
 * <p>A linked user's email counts as confirmed in Supabase, so a row someone
 * registered for themselves is left alone: nobody ever verified its email.
 */
@Service
public class SupabaseAccountLinker {
    private static final Logger log = LoggerFactory.getLogger(SupabaseAccountLinker.class);

    private final UserRepository users;
    private final SupabaseAuthClient supabase;
    private final DemoFixtures fixtures;
    private final PasswordEncoder passwords;

    public SupabaseAccountLinker(UserRepository users, SupabaseAuthClient supabase, DemoFixtures fixtures,
                                 PasswordEncoder passwords) {
        this.users = users;
        this.supabase = supabase;
        this.fixtures = fixtures;
        this.passwords = passwords;
    }

    /** Links every seeded row that has a password hash and no Supabase id yet. */
    public void linkAll() {
        if (!supabase.canManageUsers()) {
            log.info("SUPABASE_SERVICE_ROLE_KEY is not set, so no accounts were linked to Supabase.");
            return;
        }
        try {
            // Only listed if an email turns out to be taken, and then once.
            Supplier<List<SupabaseUser>> existing = SingletonSupplier.of(supabase::listUsers);
            List<SeededAccount> seeds = seededAccounts();
            int selfRegistered = 0;
            for (User user : users.findBySupabaseIdIsNullAndPasswordHashIsNotNull()) {
                if (seeds.stream().noneMatch(seed -> isStill(seed, user))) {
                    selfRegistered++;
                    continue;
                }
                try {
                    link(user, existing);
                } catch (IllegalArgumentException | DataAccessException failed) {
                    warnUnlinked("users row " + user.getId(), failed);
                }
            }
            if (selfRegistered > 0) {
                log.info("Left {} users rows unlinked: they are not accounts the app seeded.", selfRegistered);
            }
        } catch (RuntimeException failed) {
            warnUnlinked("the rest of the accounts", failed);
        }
    }

    /** What {@link AuthService#ensureDemoAccounts} and {@link DirectorySeeder} write. */
    private List<SeededAccount> seededAccounts() {
        List<SeededAccount> seeds = new ArrayList<>();
        for (DemoUser demo : fixtures.users()) {
            seeds.add(new SeededAccount(demo.email(), demo.password(), demo.role(), demo.displayName()));
        }
        for (Alum alum : DirectorySeedData.ALUMNI) {
            seeds.add(new SeededAccount(alum.email(), DirectorySeedData.PASSWORD, AccountRole.ALUMNI.name(), alum.name()));
        }
        for (SeedStudent student : DirectorySeedData.STUDENTS) {
            seeds.add(new SeededAccount(student.email(), DirectorySeedData.PASSWORD, AccountRole.STUDENT.name(), student.name()));
        }
        return seeds;
    }

    /**
     * Whether a row is this seeded account and not a sign-up that took its email
     * first. The seeders leave such a row as it is, so the email alone proves nothing.
     */
    private boolean isStill(SeededAccount seed, User user) {
        return seed.email().equals(user.getEmail())
                && seed.role().equals(user.getRole())
                && seed.name().equals(user.getDisplayName())
                && passwords.matches(seed.password(), user.getPasswordHash());
    }

    private void link(User user, Supplier<List<SupabaseUser>> existing) {
        UUID created;
        try {
            created = supabase.createUser(user.getEmail(), user.getPasswordHash(), user.getId());
        } catch (ConflictException taken) {
            linkIfCreatedFor(user, existing.get());
            return;
        }
        users.linkToSupabase(user.getId(), created);
    }

    /**
     * Links a row to the user an earlier start created for it. A user with the
     * same email is not enough: anyone can sign up to Supabase with an advisor's
     * address, but only the service role can write app_metadata.
     */
    private void linkIfCreatedFor(User user, List<SupabaseUser> existing) {
        Optional<UUID> created = existing.stream()
                .filter(found -> found.email().equalsIgnoreCase(user.getEmail()))
                .filter(found -> user.getId().equals(found.streetcarUserId()))
                .map(SupabaseUser::id)
                .findFirst();
        if (created.isEmpty()) {
            log.warn("Did not link users row {}: Supabase has a user with its email that was not created for it.", user.getId());
            return;
        }
        users.linkToSupabase(user.getId(), created.get());
    }

    private static void warnUnlinked(String what, RuntimeException failed) {
        // Only the kind of failure: the message could quote the email.
        log.warn("Could not link {} to Supabase: {}", what, failed.getClass().getSimpleName());
    }

    private record SeededAccount(String email, String password, String role, String name) {}
}
