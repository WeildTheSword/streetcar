package com.streetcar.backend.service;

import com.streetcar.backend.model.SupabaseUser;
import com.streetcar.backend.model.User;
import com.streetcar.backend.repository.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataAccessException;
import org.springframework.stereotype.Service;
import org.springframework.util.function.SingletonSupplier;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import java.util.function.Supplier;

/**
 * Gives every account that still has a password here a Supabase user to sign
 * in as, with the same password, and then clears the hash. It runs at each
 * start and only touches rows not yet linked. Nothing it meets stops the start.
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

    /** Links every row that has a password hash and no Supabase id yet. */
    public void linkAll() {
        if (!supabase.canManageUsers()) {
            log.info("SUPABASE_SERVICE_ROLE_KEY is not set, so no accounts were linked to Supabase.");
            return;
        }
        try {
            // Only listed if an email turns out to be taken, and then once.
            Supplier<List<SupabaseUser>> existing = SingletonSupplier.of(supabase::listUsers);
            for (User user : users.findBySupabaseIdIsNullAndPasswordHashIsNotNull()) {
                try {
                    link(user, existing);
                } catch (IllegalArgumentException | DataAccessException failed) {
                    warnUnlinked("users row " + user.getId(), failed);
                }
            }
        } catch (RuntimeException failed) {
            warnUnlinked("the rest of the accounts", failed);
        }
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
}
