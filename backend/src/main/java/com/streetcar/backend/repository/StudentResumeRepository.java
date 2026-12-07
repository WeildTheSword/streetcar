package com.streetcar.backend.repository;

import com.streetcar.backend.model.StudentResume;
import org.springframework.data.jpa.repository.JpaRepository;

public interface StudentResumeRepository extends JpaRepository<StudentResume, Long> {}
