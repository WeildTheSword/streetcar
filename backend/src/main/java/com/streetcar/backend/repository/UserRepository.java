package com.streetcar.backend.repository;

import com.streetcar.backend.model.User;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface UserRepository extends JpaRepository<User, Long> {

    /** Emails are stored trimmed and lower-cased, so look them up the same way. */
    Optional<User> findByEmail(String email);

    /** The account a Supabase token's subject belongs to. */
    Optional<User> findBySupabaseId(UUID supabaseId);

    boolean existsByEmail(String email);

    /** Every account with this role, for the advisor's student list. */
    List<User> findByRole(String role, Sort sort);

    long countByRole(String role);

    /** Records that this account finished the fingerprint, keeping the first time if it had already. */
    @Modifying
    @Transactional
    @Query("update User u set u.onboardedAt = :at where u.id = :id and u.onboardedAt is null")
    int markOnboarded(@Param("id") long id, @Param("at") OffsetDateTime at);

    /** Points a row at its Supabase user. Only the seeded directory people are linked this way. */
    @Transactional
    @Modifying
    @Query("update User u set u.supabaseId = :supabaseId where u.id = :id")
    int linkToSupabase(@Param("id") long id, @Param("supabaseId") UUID supabaseId);
}
