package com.streetcar.backend.repository;

import com.streetcar.backend.model.StudentActionDone;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface StudentActionDoneRepository extends JpaRepository<StudentActionDone, StudentActionDone.Key> {
    List<StudentActionDone> findByUserId(Long userId);

    Optional<StudentActionDone> findByUserIdAndActionKey(Long userId, String actionKey);
}
