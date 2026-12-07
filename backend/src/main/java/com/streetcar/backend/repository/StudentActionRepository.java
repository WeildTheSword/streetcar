package com.streetcar.backend.repository;

import com.streetcar.backend.model.StudentAction;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.OffsetDateTime;
import java.util.List;

public interface StudentActionRepository extends JpaRepository<StudentAction, Long> {
    List<StudentAction> findByUserIdOrderByIdAsc(Long userId);

    /** Sets (or, with null, clears) when the student's own action was done; 0 when it is not theirs. */
    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("update StudentAction a set a.doneAt = :doneAt where a.id = :id and a.userId = :userId")
    int markDone(@Param("id") Long id, @Param("userId") Long userId, @Param("doneAt") OffsetDateTime doneAt);

    /** Deletes the action if it is this student's; returns how many rows went. */
    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("delete from StudentAction a where a.id = :id and a.userId = :userId")
    int deleteOwned(@Param("id") Long id, @Param("userId") Long userId);
}
