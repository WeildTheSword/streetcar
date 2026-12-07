package com.streetcar.backend.repository;

import com.streetcar.backend.model.SavedCourse;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface SavedCourseRepository extends JpaRepository<SavedCourse, Long> {
    /** The student's schedule, oldest first. */
    List<SavedCourse> findByUserIdOrderByIdAsc(Long userId);

    Optional<SavedCourse> findByUserIdAndEntryKey(Long userId, String entryKey);

    long countByUserId(Long userId);

    /** Returns how many rows went: 0 when the entry was not saved. */
    long deleteByUserIdAndEntryKey(Long userId, String entryKey);
}
