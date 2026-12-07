package com.streetcar.backend.repository;

import com.streetcar.backend.model.AdvisingAppointment;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.OffsetDateTime;
import java.util.List;

public interface AppointmentRepository extends JpaRepository<AdvisingAppointment, Long> {
    List<AdvisingAppointment> findByAdvisorIdOrderByStartsAtAsc(Long advisorId);

    List<AdvisingAppointment> findByStudentIdOrderByStartsAtAsc(Long studentId);

    /** A student's appointments from {@code from} on, such as those still to come. */
    long countByStudentIdAndStartsAtGreaterThanEqual(Long studentId, OffsetDateTime from);

    /** From {@code from} inclusive to {@code to} exclusive, such as one day. */
    List<AdvisingAppointment> findByAdvisorIdAndStartsAtGreaterThanEqualAndStartsAtLessThanOrderByStartsAtAsc(
            Long advisorId, OffsetDateTime from, OffsetDateTime to);

    /**
     * The user's appointments, on either side, that started after {@code after}
     * and no later than {@code now}. With {@code after} set to now less the
     * length of a session, those are the ones under way. Latest start first.
     */
    @Query("select a from AdvisingAppointment a where (a.advisor.id = :userId or a.student.id = :userId) "
            + "and a.startsAt <= :now and a.startsAt > :after order by a.startsAt desc, a.id desc")
    List<AdvisingAppointment> findStartedBetween(@Param("userId") Long userId,
                                                 @Param("after") OffsetDateTime after,
                                                 @Param("now") OffsetDateTime now);
}
