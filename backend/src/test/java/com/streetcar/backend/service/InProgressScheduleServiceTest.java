package com.streetcar.backend.service;

import com.streetcar.backend.model.AuditCourse;
import com.streetcar.backend.model.CatalogCourse;
import com.streetcar.backend.model.CatalogSection;
import com.streetcar.backend.model.Rating;
import com.streetcar.backend.model.ScheduleEntry;
import com.streetcar.backend.repository.CatalogRepository;
import org.springframework.jdbc.core.JdbcTemplate;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.util.Collections;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class InProgressScheduleServiceTest {
    private static final Rating RATING = new Rating(4.5, 12, 3.0, 80, Rating.PROFILE_URL + "2212280");

    private CatalogRepository catalog;
    private ScheduleService schedule;
    private JdbcTemplate jdbc;
    private InProgressScheduleService service;

    @BeforeEach
    void setUp() {
        catalog = mock(CatalogRepository.class);
        schedule = mock(ScheduleService.class);
        jdbc = mock(JdbcTemplate.class);
        service = new InProgressScheduleService(catalog, schedule, jdbc);
        when(schedule.forStudent(5L)).thenReturn(List.of());
        when(catalog.findCourses(any(), any())).thenReturn(List.of());
        when(catalog.findSections(any())).thenReturn(List.of());
    }

    private static AuditCourse taking(String code, String term) {
        return new AuditCourse(code, "Transcript title of " + code, term, null, 3, "IN_PROGRESS");
    }

    private static CatalogCourse catalogCourse(long id, String code) {
        return new CatalogCourse(id, CatalogService.TERM, code, "Catalogue title of " + code, 4.0, "4", null);
    }

    private static CatalogSection section(long id, long courseId, String crn, String number, Rating rating) {
        return new CatalogSection(id, courseId, crn, number, "Dr. Roux " + crn, "MW 3:30-4:45 pm " + crn,
                "Room 1", rating);
    }

    @Test
    void aCourseWithOneCatalogueSectionIsSavedAsThatSectionLikeAHeart() {
        // Arrange
        when(catalog.findCourses(CatalogService.TERM, List.of("CMPS 3300"))).thenReturn(List.of(catalogCourse(1, "CMPS 3300")));
        when(catalog.findSections(List.of(1L))).thenReturn(List.of(section(10, 1, "31001", "01", RATING)));

        // Act
        service.addCurrentTerm(5L, List.of(taking("CMPS 3300", "2026 Fall")));

        // Assert
        verify(schedule).add(5L, new ScheduleEntry("CMPS 3300", "Catalogue title of CMPS 3300", 4.0,
                "Dr. Roux 31001", "MW 3:30-4:45 pm 31001", "01", "31001", RATING));
    }

    @Test
    void aCourseWithSeveralSectionsIsSavedByCodeWithNoCrnOrMeeting() {
        // Arrange
        when(catalog.findCourses(any(), any())).thenReturn(List.of(catalogCourse(2, "EBIO 1010")));
        when(catalog.findSections(any())).thenReturn(List.of(
                section(20, 2, "32001", "01", null), section(21, 2, "32002", "02", null)));

        // Act
        service.addCurrentTerm(5L, List.of(taking("EBIO 1010", "Fall 2026")));

        // Assert
        verify(schedule).add(5L, new ScheduleEntry("EBIO 1010", "Catalogue title of EBIO 1010", 4.0,
                null, null, null, null, null));
    }

    @Test
    void aCourseNotInTheCatalogueIsSavedByCodeWithTheTranscriptTitleAndCredits() {
        // Act
        service.addCurrentTerm(5L, List.of(taking("SRED 4555", "2026 Fall")));

        // Assert
        verify(schedule).add(5L, new ScheduleEntry("SRED 4555", "Transcript title of SRED 4555", 3.0,
                null, null, null, null, null));
    }

    @Test
    void aCourseAlreadyOnTheScheduleIsLeftAloneWhetherHeartedByCrnOrByCode() {
        // Arrange
        when(schedule.forStudent(5L)).thenReturn(List.of(
                new ScheduleEntry("CMPS 3510", "Hearted", 3.0, "Dr. Roux", "MW 1 pm", "02", "31777", null),
                new ScheduleEntry("CMPS 4150", "Hearted", 3.0, null, null, null, null, null)));

        // Act
        service.addCurrentTerm(5L, List.of(taking("CMPS 3510", "2026 Fall"), taking("CMPS 4150", "2026 Fall")));

        // Assert
        verify(schedule, never()).add(any(Long.class), any());
    }

    @Test
    void onlyInProgressCoursesOfTheCatalogueTermAreAdded() {
        // Arrange
        AuditCourse done = new AuditCourse("ACCT 2010", "Accounting", "2026 Fall", "A", 3, "COMPLETED");

        // Act
        service.addCurrentTerm(5L, List.of(done, taking("PHIL 1010", "2025 Fall"), taking("PHIL 1020", "Spring 2026"),
                taking("PHIL 1030", "Unknown term")));

        // Assert
        verify(schedule, never()).add(any(Long.class), any());
        verify(catalog, never()).findCourses(any(), any());
    }

    @Test
    void savingTheSameCoursesTwiceAddsEachOnce() {
        // Arrange
        when(schedule.forStudent(5L)).thenReturn(List.of(), List.of(
                new ScheduleEntry("SRED 4555", "Transcript title of SRED 4555", 3.0, null, null, null, null, null)));

        // Act
        service.addCurrentTerm(5L, List.of(taking("SRED 4555", "2026 Fall"), taking("SRED 4555", "2026 Fall")));

        // Assert
        verify(schedule, times(1)).add(any(Long.class), any());
    }

    @Test
    void aFullScheduleStopsTheAdditionsWithoutFailingTheSave() {
        // Arrange
        when(schedule.forStudent(5L)).thenReturn(Collections.nCopies(ScheduleService.MAX_ENTRIES,
                new ScheduleEntry("OLDX 1000", "Old", 3.0, null, null, null, null, null)));

        // Act
        service.addCurrentTerm(5L, List.of(taking("SRED 4555", "2026 Fall")));

        // Assert
        verify(schedule, never()).add(any(Long.class), any());
    }

    @Test
    void theTermIsRecognisedInBothPrintedOrders() {
        // Assert
        assertTrue(CatalogService.isCurrentTerm("2026 Fall"));
        assertTrue(CatalogService.isCurrentTerm(" fall 2026 "));
        assertFalse(CatalogService.isCurrentTerm("2025 Fall"));
        assertFalse(CatalogService.isCurrentTerm("2026 Spring"));
        assertFalse(CatalogService.isCurrentTerm(null));
        assertEquals("Fall 2026", CatalogService.TERM_NAME);
    }

    @Test
    void everyStudentItRunsForIsMarkedSyncedEvenWithNothingInProgress() {
        // Act
        service.addCurrentTerm(5L, List.of());

        // Assert
        verify(jdbc).update(InProgressScheduleService.MARK_SYNCED, 5L, 5L);
    }
}
