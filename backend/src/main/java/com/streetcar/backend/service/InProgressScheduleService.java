package com.streetcar.backend.service;

import com.streetcar.backend.model.AuditCourse;
import com.streetcar.backend.model.CatalogCourse;
import com.streetcar.backend.model.CatalogSection;
import com.streetcar.backend.model.ScheduleEntry;
import com.streetcar.backend.repository.CatalogRepository;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * Puts the courses a transcript lists as in progress this term on the student's schedule
 * (SCRUM-188). It only adds: an entry the student already has, hearted or not, is never
 * changed or removed. Each student it runs for is marked synced, so InProgressScheduleBackfill
 * leaves them alone after that (SCRUM-203).
 */
@Service
public class InProgressScheduleService {
    private final CatalogRepository catalog;
    private final ScheduleService schedule;
    private final JdbcTemplate jdbc;

    static final String MARK_SYNCED = "INSERT INTO in_progress_synced (user_id) SELECT CAST(? AS BIGINT) "
            + "WHERE NOT EXISTS (SELECT 1 FROM in_progress_synced WHERE user_id = CAST(? AS BIGINT))";

    public InProgressScheduleService(CatalogRepository catalog, ScheduleService schedule, JdbcTemplate jdbc) {
        this.catalog = catalog;
        this.schedule = schedule;
        this.jdbc = jdbc;
    }

    /**
     * Adds each IN_PROGRESS course of the catalogue term whose code is not on the schedule yet.
     * One catalogue section is saved as that section, as a heart would; several sections (or none
     * in the catalogue) are saved by code, for the student to choose from. A full schedule
     * stops the additions rather than failing the save.
     */
    @Transactional
    public void addCurrentTerm(long userId, List<AuditCourse> courses) {
        jdbc.update(MARK_SYNCED, userId, userId);
        List<AuditCourse> current = courses.stream()
                .filter(c -> "IN_PROGRESS".equals(c.status()) && CatalogService.isCurrentTerm(c.term()))
                .toList();
        if (current.isEmpty()) {
            return;
        }
        List<ScheduleEntry> saved = schedule.forStudent(userId);
        Set<String> onSchedule = new HashSet<>();
        saved.forEach(e -> onSchedule.add(e.code()));
        int room = ScheduleService.MAX_ENTRIES - saved.size();

        Map<String, CatalogCourse> inCatalogue = catalog.findCourses(CatalogService.TERM,
                current.stream().map(AuditCourse::code).distinct().toList()).stream()
                .collect(Collectors.toMap(CatalogCourse::getCode, Function.identity(), (a, b) -> a));
        Map<Long, List<CatalogSection>> sections = inCatalogue.isEmpty() ? Map.of()
                : catalog.findSections(inCatalogue.values().stream().map(CatalogCourse::getId).toList()).stream()
                        .collect(Collectors.groupingBy(CatalogSection::getCourseId));

        for (AuditCourse course : current) {
            if (room <= 0) {
                return;
            }
            if (!onSchedule.add(course.code())) {
                continue;
            }
            schedule.add(userId, entryFor(course, inCatalogue.get(course.code()), sections));
            room--;
        }
    }

    private static ScheduleEntry entryFor(AuditCourse course, CatalogCourse found,
                                          Map<Long, List<CatalogSection>> sections) {
        if (found == null) {
            return new ScheduleEntry(course.code(), course.title(), course.credits(), null, null, null, null, null);
        }
        List<CatalogSection> own = sections.getOrDefault(found.getId(), List.of());
        if (own.size() == 1) {
            CatalogSection only = own.get(0);
            return new ScheduleEntry(found.getCode(), found.getTitle(), found.getCredits(), only.getInstructor(),
                    only.getMeeting(), only.getSection(), only.getCrn(), only.getRating());
        }
        return new ScheduleEntry(found.getCode(), found.getTitle(), found.getCredits(), null, null, null, null, null);
    }
}
