package com.streetcar.backend.service;

import com.streetcar.backend.model.AuthenticatedUser;
import com.streetcar.backend.model.User;
import com.streetcar.backend.repository.UserRepository;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;

import java.util.Map;
import java.util.Optional;
import java.util.UUID;

/**
 * Finds the users row behind a Supabase token, or creates one as a STUDENT the
 * first time Supabase vouches for someone. The role always comes from that row:
 * Supabase tokens carry none of ours, and a signed-in user can edit their own
 * user_metadata, so a role found there means nothing.
 */
@Service
public class SupabaseUserService {
    /** The width of users.display_name. */
    private static final int MAX_NAME = 120;

    private final UserRepository users;

    public SupabaseUserService(UserRepository users) {
        this.users = users;
    }

    /** The account for a verified token's subject, or empty if the token cannot stand for one. */
    public Optional<AuthenticatedUser> userFor(String subject, Map<String, Object> claims) {
        UUID supabaseId;
        try {
            supabaseId = UUID.fromString(subject);
        } catch (IllegalArgumentException | NullPointerException notASupabaseId) {
            return Optional.empty();
        }
        return users.findBySupabaseId(supabaseId)
                .or(() -> create(supabaseId, claims))
                .map(user -> new AuthenticatedUser(user.getId(), user.getRole()));
    }

    private Optional<User> create(UUID supabaseId, Map<String, Object> claims) {
        if (!(claims.get("email") instanceof String claimed) || claimed.isBlank()) {
            return Optional.empty();
        }
        String email = claimed.trim().toLowerCase();
        // Never adopt a row by its email: with email confirmation off, anyone can
        // sign up with an advisor's address and would inherit the advisor's role.
        if (users.existsByEmail(email)) {
            return Optional.empty();
        }
        User user = User.fromSupabase(supabaseId, email, AccountRole.STUDENT.name(), displayName(email, claims));
        try {
            return Optional.of(users.saveAndFlush(user));
        } catch (DataIntegrityViolationException createdMeanwhile) {
            // Another of this user's requests got there first.
            return users.findBySupabaseId(supabaseId);
        }
    }

    /** Apple's hidden-email addresses are random strings, so they make a poor name. */
    private static final String APPLE_RELAY_DOMAIN = "@privaterelay.appleid.com";

    private static String displayName(String email, Map<String, Object> claims) {
        String name = email.toLowerCase().endsWith(APPLE_RELAY_DOMAIN) ? "New student" : email.split("@", 2)[0];
        if (claims.get("user_metadata") instanceof Map<?, ?> metadata) {
            for (String key : new String[] {"full_name", "name"}) {
                if (metadata.get(key) instanceof String given && !given.isBlank()) {
                    name = given.trim();
                    break;
                }
            }
        }
        return name.length() > MAX_NAME ? name.substring(0, MAX_NAME) : name;
    }
}
