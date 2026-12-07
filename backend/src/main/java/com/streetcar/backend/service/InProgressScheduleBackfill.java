package com.streetcar.backend.service;

import com.streetcar.backend.model.AuditCourse;
import com.streetcar.backend.repository.CompletedCourseRepository;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import java.util.List;

/**
 * Puts this term's in-progress courses on the schedule of every student whose transcript
 * was saved before SCRUM-188 did that on save (SCRUM-203). Runs on every start, but each
 * student only once: InProgressScheduleService marks them synced, so a course they later
 * take off their schedule is not put back.
 */
@Service
public class InProgressScheduleBackfill {
    static final String UNSYNCED = "SELECT DISTINCT c.user_id FROM completed_courses c "
            + "WHERE c.status = 'IN_PROGRESS' "
            + "AND NOT EXISTS (SELECT 1 FROM in_progress_synced s WHERE s.user_id = c.user_id) "
            + "ORDER BY c.user_id";

    private final JdbcTemplate jdbc;
    private final CompletedCourseRepository courses;
    private final InProgressScheduleService inProgress;

    public InProgressScheduleBackfill(JdbcTemplate jdbc, CompletedCourseRepository courses,
                                      InProgressScheduleService inProgress) {
        this.jdbc = jdbc;
        this.courses = courses;
        this.inProgress = inProgress;
    }

    /** Syncs every student not synced yet who has a course in progress; returns how many. */
    public int run() {
        List<Long> students = jdbc.queryForList(UNSYNCED, Long.class);
        for (Long id : students) {
            List<AuditCourse> saved = courses.findForUser(id).stream()
                    .map(c -> new AuditCourse(c.getCode(), c.getTitle(), c.getTerm(), c.getGrade(),
                            c.getCredits(), c.getStatus()))
                    .toList();
            inProgress.addCurrentTerm(id, saved);
        }
        return students.size();
    }
}
