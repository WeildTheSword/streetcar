package com.streetcar.backend.config;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;

/**
 * BCrypt is here only for seeding: a demo account is stored with a hash, which
 * SupabaseAccountLinker then hands to Supabase and clears. Sign-up and sign-in
 * never hash or check a password here; Supabase Auth does both.
 */
@Configuration
public class PasswordConfig {

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }
}
