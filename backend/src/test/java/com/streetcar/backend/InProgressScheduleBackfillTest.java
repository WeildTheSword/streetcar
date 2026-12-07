package com.streetcar.backend;

import com.streetcar.backend.model.CompletedCourse;
import com.streetcar.backend.model.ScheduleEntry;
import com.streetcar.backend.model.User;
import com.streetcar.backend.repository.CompletedCourseRepository;
import com.streetcar.backend.repository.UserRepository;
import com.streetcar.backend.service.InProgressScheduleBackfill;
import com.streetcar.backend.service.ScheduleService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * A transcript saved before SCRUM-188 kept its in-progress courses off the schedule; the
 * backfill puts them there once per student, and never again after that (SCRUM-203).
 */
@SpringBootTest
class InProgressScheduleBackfillTest {
    @Autowired
    private InProgressScheduleBackfill backfill;
    @Autowired
    private ScheduleService schedule;
    @Autowired
    private UserRepository users;
    @Autowired
    private CompletedCourseRepository courses;

    private User alex;

    @BeforeEach
    void seed() {
        courses.deleteAll();
        users.deleteAll();
        alex = users.save(new User("alex@tulane.edu", null, "STUDENT", "Alex Rivera"));
        courses.saveAll(List.of(
                new CompletedCourse(alex, "ZZZZ 4150", "Senior Seminar", "2026 Fall", null, 3, "IN_PROGRESS"),
                new CompletedCourse(alex, "ZZZZ 3510", "Field Methods", "2026 Fall", null, 3, "IN_PROGRESS"),
                new CompletedCourse(alex, "ZZZZ 2010", "Earlier Course", "2026 Spring", "A", 3, "COMPLETED")));
    }

    private List<String> codesOnSchedule() {
        return schedule.forStudent(alex.getId()).stream().map(ScheduleEntry::code).sorted().toList();
    }

    @Test
    void aTranscriptSavedBeforeTheFixGetsItsCurrentTermCoursesOnTheScheduleOnce() {
        // Act
        int first = backfill.run();
        int second = backfill.run();

        // Assert
        assertEquals(1, first);
        assertEquals(0, second);
        assertEquals(List.of("ZZZZ 3510", "ZZZZ 4150"), codesOnSchedule());
    }

    @Test
    void aCourseTheStudentTookOffTheScheduleIsNotPutBackOnALaterStart() {
        // Arrange
        backfill.run();
        schedule.remove(alex.getId(), "ZZZZ 4150");

        // Act
        int again = backfill.run();

        // Assert
        assertEquals(0, again);
        assertEquals(List.of("ZZZZ 3510"), codesOnSchedule());
    }

    @Test
    void aStudentWithNothingInProgressIsLeftAlone() {
        // Arrange
        courses.deleteAll();
        courses.save(new CompletedCourse(alex, "ZZZZ 2010", "Earlier Course", "2026 Spring", "A", 3, "COMPLETED"));

        // Act
        int done = backfill.run();

        // Assert
        assertEquals(0, done);
        assertTrue(codesOnSchedule().isEmpty());
    }
}
