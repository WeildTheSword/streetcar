package com.streetcar.backend.repository;

import com.streetcar.backend.model.HuddlePresence;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface HuddlePresenceRepository extends JpaRepository<HuddlePresence, HuddlePresence.Key> {
    /** Everyone in one appointment's huddle. */
    List<HuddlePresence> findByIdAppointmentId(Long appointmentId);
}
