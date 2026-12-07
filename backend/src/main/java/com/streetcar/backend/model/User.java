package com.streetcar.backend.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.OneToMany;
import jakarta.persistence.OrderBy;
import jakarta.persistence.Table;

import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.UUID;

/**
 * A person in the "users" table. Supabase Auth keeps every password; nothing
 * here writes passwordHash any more, and only rows from before Supabase still
 * hold one. A seeded directory person gets a supabaseId from
 * SupabaseAccountLinker at startup. A Supabase token's subject is the
 * supabaseId; everything else here points at the numeric id.
 */
@Entity
@Table(name = "users")
public class User {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true)
    private String email;

    @Column(name = "password_hash")
    private String passwordHash;

    /** The "sub" of this person's Supabase tokens, or null until they have signed in with one. */
    @Column(name = "supabase_id", unique = true)
    private UUID supabaseId;

    /** STUDENT or ADVISOR, the name of an {@code AccountRole}. */
    @Column(nullable = false)
    private String role;

    @Column(name = "display_name", nullable = false)
    private String displayName;

    /** When the student finished the fingerprint onboarding, or null. Written only by UserRepository.markOnboarded. */
    @Column(name = "onboarded_at", insertable = false, updatable = false)
    private OffsetDateTime onboardedAt;

    /** Set by the database when the row is inserted, so Hibernate never writes it. */
    @Column(name = "created_at", insertable = false, updatable = false)
    private OffsetDateTime createdAt;

    /**
     * The other side of Submission.user: one account owns many submissions,
     * through submissions.user_id. Newest first. Lazy, so read it inside a transaction.
     */
    @OneToMany(mappedBy = "user")
    @OrderBy("id DESC")
    private List<Submission> submissions = new ArrayList<>();

    /** For Hibernate only. */
    protected User() {}

    public User(String email, String passwordHash, String role, String displayName) {
        this.email = email;
        this.passwordHash = passwordHash;
        this.role = role;
        this.displayName = displayName;
    }

    /** An account Supabase signs in, so no password is kept here. */
    public static User fromSupabase(UUID supabaseId, String email, String role, String displayName) {
        User user = new User(email, null, role, displayName);
        user.supabaseId = supabaseId;
        return user;
    }

    public Long getId() { return id; }
    public UUID getSupabaseId() { return supabaseId; }
    public String getEmail() { return email; }
    public String getPasswordHash() { return passwordHash; }
    public String getRole() { return role; }
    public String getDisplayName() { return displayName; }
    public OffsetDateTime getCreatedAt() { return createdAt; }
    public OffsetDateTime getOnboardedAt() { return onboardedAt; }
    public List<Submission> getSubmissions() { return Collections.unmodifiableList(submissions); }
}
