package com.streetcar.backend.repository;

import com.streetcar.backend.model.StudentOnboarding;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.OffsetDateTime;

public interface StudentOnboardingRepository extends JpaRepository<StudentOnboarding, Long> {

    /**
     * Overwrites the student's answers in place and returns how many rows changed,
     * 0 when they have none yet. StudentOnboarding has no setters, so this is how
     * a second save replaces the first.
     */
    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("update StudentOnboarding o set o.major = :major, o.expectedGraduation = :graduation, "
            + "o.careerGoal = :goal, o.focus = :focus, o.updatedAt = :updatedAt where o.userId = :userId")
    int replace(@Param("userId") Long userId, @Param("major") String major, @Param("graduation") String graduation,
                @Param("goal") String goal, @Param("focus") String focus, @Param("updatedAt") OffsetDateTime updatedAt);
}
