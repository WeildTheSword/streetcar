package com.streetcar.backend.repository;

import com.streetcar.backend.model.ClassmateRow;
import com.streetcar.backend.model.SavedCourse;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface SavedCourseRepository extends JpaRepository<SavedCourse, Long> {
    /** The student's schedule, oldest first. */
    List<SavedCourse> findByUserIdOrderByIdAsc(Long userId);

    Optional<SavedCourse> findByUserIdAndEntryKey(Long userId, String entryKey);

    long countByUserId(Long userId);

    /** Returns how many rows went: 0 when the entry was not saved. */
    long deleteByUserIdAndEntryKey(Long userId, String entryKey);

    /**
     * Every other student who has any of these keys saved, with their character when they
     * have one, in the order they saved it: one query for all the keys.
     */
    @Query("select new com.streetcar.backend.model.ClassmateRow(s.entryKey, u.displayName, c.peepId, c.skin, c.clothes) "
            + "from SavedCourse s join s.user u left join UserCharacter c on c.userId = u.id "
            + "where s.entryKey in :keys and u.id <> :userId and u.role = 'STUDENT' order by s.id")
    List<ClassmateRow> findClassmates(@Param("keys") Collection<String> keys, @Param("userId") Long userId);
}
