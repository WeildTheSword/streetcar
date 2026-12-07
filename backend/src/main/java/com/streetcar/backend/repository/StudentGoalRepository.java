package com.streetcar.backend.repository;

import com.streetcar.backend.model.StudentGoal;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.OffsetDateTime;

public interface StudentGoalRepository extends JpaRepository<StudentGoal, Long> {

    /**
     * Overwrites the student's goal in place and returns how many rows changed,
     * 0 when they have none yet. StudentGoal has no setters, so this is how a
     * second save replaces the first.
     */
    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("update StudentGoal g set g.targetRole = :role, g.targetCompany = :company, g.updatedAt = :updatedAt "
            + "where g.userId = :userId")
    int replace(@Param("userId") Long userId, @Param("role") String role, @Param("company") String company,
                @Param("updatedAt") OffsetDateTime updatedAt);
}
