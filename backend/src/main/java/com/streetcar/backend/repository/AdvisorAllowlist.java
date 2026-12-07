package com.streetcar.backend.repository;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.util.Locale;

/**
 * The emails allowed to make an advisor account, from the advisor_emails table.
 * Kept by hand (Supabase's table editor, or SQL) by whoever runs the career center's Streetcar.
 */
@Repository
public class AdvisorAllowlist {
    private final JdbcTemplate jdbc;

    public AdvisorAllowlist(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    /** Whether this email may sign up as an advisor; case and surrounding spaces are ignored. */
    public boolean allows(String email) {
        if (email == null || email.isBlank()) {
            return false;
        }
        Integer found = jdbc.queryForObject(
                "SELECT COUNT(*) FROM advisor_emails WHERE email = ?", Integer.class,
                email.trim().toLowerCase(Locale.ROOT));
        return found != null && found > 0;
    }
}
