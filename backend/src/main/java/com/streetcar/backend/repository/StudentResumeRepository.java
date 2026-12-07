package com.streetcar.backend.repository;

import com.streetcar.backend.model.StudentResume;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;

public interface StudentResumeRepository extends JpaRepository<StudentResume, Long> {
    /** Which of these accounts have a saved resume: ids only, one query, the JSON is not loaded. */
    @Query("select r.userId from StudentResume r where r.userId in :ids")
    List<Long> findUserIdsWithResume(@Param("ids") Collection<Long> ids);
}
