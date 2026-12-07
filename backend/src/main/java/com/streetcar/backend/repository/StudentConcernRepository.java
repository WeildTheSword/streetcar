package com.streetcar.backend.repository;

import com.streetcar.backend.model.StudentConcern;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface StudentConcernRepository extends JpaRepository<StudentConcern, Long> {
    /** The student's concerns in their own order. */
    List<StudentConcern> findByUserIdOrderByPositionAsc(Long userId);

    /** Deletes every concern of the student at once, before the new list is written. */
    @Modifying
    @Query("delete from StudentConcern c where c.userId = :userId")
    int deleteAllOfUser(@Param("userId") Long userId);
}
