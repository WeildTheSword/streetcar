package com.streetcar.backend.service;

import com.streetcar.backend.model.AuthRequest;
import com.streetcar.backend.model.AuthResponse;
import com.streetcar.backend.model.AuthenticatedUser;
import com.streetcar.backend.model.DemoUser;
import com.streetcar.backend.model.Identity;
import com.streetcar.backend.model.SessionInfo;
import com.streetcar.backend.model.SignupRequest;
import com.streetcar.backend.model.SupabaseSession;
import com.streetcar.backend.model.User;
import com.streetcar.backend.repository.AdvisorAllowlist;
import com.streetcar.backend.repository.UserCharacterRepository;
import com.streetcar.backend.repository.UserRepository;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import java.util.Optional;

/**
 * Sign-up and sign-in, both through Supabase Auth. A successful one returns
 * Supabase's own access token, so every request afterwards goes through the
 * same token check however the person signed in. The "users" row adds what
 * Supabase does not know: the role and the name.
 *
 * <p>Accounts are real, but the dashboards are still the demo's: each role
 * points at its fixture profile, and the signed-in user's name is worn over it.
 */
@Service
public class AuthService {
    /** The widths of users.display_name and users.email. */
    private static final int MAX_NAME = 120;
    private static final int MAX_EMAIL = 255;

    private final AdvisorAllowlist advisors;
    private final UserRepository users;
    private final SupabaseAuthClient supabase;
    private final SupabaseUserService accounts;
    private final PasswordEncoder passwords;
    private final DemoFixtures fixtures;
    private final DemoSessionState session;
    private final UserCharacterRepository characters;

    public AuthService(UserRepository users, SupabaseAuthClient supabase, SupabaseUserService accounts,
                       PasswordEncoder passwords, DemoFixtures fixtures, DemoSessionState session,
                       AdvisorAllowlist advisors, UserCharacterRepository characters) {
        this.characters = characters;
        this.users = users;
        this.advisors = advisors;
        this.supabase = supabase;
        this.accounts = accounts;
        this.passwords = passwords;
        this.fixtures = fixtures;
        this.session = session;
    }

    /**
     * Creates an account and signs it in, or returns empty if a field is blank or the email is taken.
     *
     * @throws EmailNotConfirmedException if the account was created but its email must be confirmed first
     */
    public Optional<AuthResponse> signUp(SignupRequest request) {
        if (!isComplete(request)) {
            return Optional.empty();
        }
        String email = normalize(request.email());
        String name = request.name().trim();
        // Checked before Supabase keeps a user whose row could then not be saved.
        if (name.length() > MAX_NAME || email.length() > MAX_EMAIL) {
            throw new IllegalArgumentException("Use a shorter name or email address.");
        }
        if (users.existsByEmail(email)) {
            return Optional.empty();
        }
        // Nobody chooses to be an advisor: an email on the advisor list makes one, any other a student.
        AccountRole role = advisors.allows(email) ? AccountRole.ADVISOR : AccountRole.STUDENT;
        SupabaseSession created;
        User user;
        try {
            created = supabase.signUp(email, request.password(), name);
            user = users.saveAndFlush(User.fromSupabase(created.userId(), email, role.name(), name));
        } catch (ConflictException | DataIntegrityViolationException taken) {
            // By a Supabase user, or by another sign-up between the check and the insert.
            return Optional.empty();
        }
        if (created.accessToken() == null) {
            throw new EmailNotConfirmedException();
        }
        return Optional.of(startSession(created.accessToken(), user));
    }

    /**
     * Signs in with an email and password, or returns empty if they don't match an account. The
     * account is the one linked to the Supabase user, never the one with the same email: anyone
     * can sign up with someone else's address.
     */
    public Optional<AuthResponse> signIn(AuthRequest request) {
        if (request == null || request.email() == null || request.password() == null) {
            return Optional.empty();
        }
        return supabase.signIn(normalize(request.email()), request.password())
            .flatMap(found -> accounts.userFor(found.userId().toString(), found.claims())
                .flatMap(who -> users.findById(who.id()))
                .map(user -> startSession(found.accessToken(), user)));
    }

    /** The signed-in user's role and profile, for a token that carries neither. */
    public Optional<SessionInfo> currentSession(AuthenticatedUser who) {
        return users.findById(who.id()).map(this::wearProfile);
    }

    /**
     * Adds the built-in demo accounts from {@link DemoFixtures} if they are missing. They are stored
     * with a BCrypt hash only so that {@link SupabaseAccountLinker} can hand it to Supabase.
     */
    public void ensureDemoAccounts() {
        for (DemoUser demo : fixtures.users()) {
            if (!users.existsByEmail(demo.email())) {
                users.save(new User(demo.email(), passwords.encode(demo.password()),
                    demo.role(), demo.displayName()));
            }
        }
    }

    private AuthResponse startSession(String token, User user) {
        SessionInfo session = wearProfile(user);
        return new AuthResponse(token, session.role(), session.profileId(), session.displayName(),
            session.initials(), session.subtitle(), session.onboarded(), session.hasCharacter());
    }

    /** Wears the user's name over their role's fixture profile and describes the signed-in session. */
    private SessionInfo wearProfile(User user) {
        AccountRole role = AccountRole.valueOf(user.getRole());
        String profileId = role.fixtureProfileId();
        Identity who = new Identity(user.getDisplayName(), Names.initials(user.getDisplayName()));
        if (profileId != null) {
            session.setIdentity(profileId, who);
        }
        return new SessionInfo(
            role.name(),
            profileId,
            who.name(),
            who.initials(),
            role.defaultSubtitle(),
            role.isOnboarded(profileId, session),
            user.getId() != null && characters.existsById(user.getId()));
    }

    private static boolean isComplete(SignupRequest request) {
        return request != null
            && !isBlank(request.name())
            && !isBlank(request.email())
            && !isBlank(request.password());
    }

    private static String normalize(String email) {
        return email.trim().toLowerCase();
    }

    private static boolean isBlank(String value) {
        return value == null || value.trim().isEmpty();
    }

}
