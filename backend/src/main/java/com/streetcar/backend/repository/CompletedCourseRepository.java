package com.streetcar.backend.repository;

import com.streetcar.backend.model.CompletedCourse;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface CompletedCourseRepository extends JpaRepository<CompletedCourse, Long> {

    /** The student's saved courses, in the order they were saved. */
    @Query("select c from CompletedCourse c where c.user.id = :userId order by c.id")
    List<CompletedCourse> findForUser(@Param("userId") Long userId);

    /** Removes the student's whole list, before a new one is saved in its place. */
    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("delete from CompletedCourse c where c.user.id = :userId")
    int deleteForUser(@Param("userId") Long userId);
}
