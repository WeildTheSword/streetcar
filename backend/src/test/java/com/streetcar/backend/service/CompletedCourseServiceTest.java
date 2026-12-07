package com.streetcar.backend.service;

import com.streetcar.backend.model.AuditCourse;
import com.streetcar.backend.model.AuditReading;
import com.streetcar.backend.model.CompletedCourse;
import com.streetcar.backend.model.CompletedCourseEntry;
import com.streetcar.backend.model.User;
import com.streetcar.backend.repository.CatalogRepository;
import com.streetcar.backend.repository.CompletedCourseRepository;
import com.streetcar.backend.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

import java.nio.charset.StandardCharsets;
import java.util.Collections;
import java.util.List;
import java.util.NoSuchElementException;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

class CompletedCourseServiceTest {
    /** Clearly fake: only the first bytes matter to the service, which checks for the PDF marker. */
    private static final byte[] FAKE_PDF = "%PDF-1.7 synthetic test bytes".getBytes(StandardCharsets.US_ASCII);

    private DegreeAuditReader reader;
    private CompletedCourseRepository courses;
    private CatalogRepository catalog;
    private UserRepository users;
    private CompletedCourseService service;

    @BeforeEach
    void setUp() {
        reader = mock(DegreeAuditReader.class);
        courses = mock(CompletedCourseRepository.class);
        catalog = mock(CatalogRepository.class);
        users = mock(UserRepository.class);
        service = new CompletedCourseService(reader, courses, catalog, users);
    }

    private static AuditCourse course(String code, String term, String grade, double credits, String status) {
        return new AuditCourse(code, "Title of " + code, term, grade, credits, status);
    }

    @Test
    void readingNeedsConsentAndNeverCallsTheReaderWithoutIt() {
        // Act
        IllegalArgumentException error = assertThrows(IllegalArgumentException.class,
                () -> service.readAudit(FAKE_PDF, false));

        // Assert
        assertTrue(error.getMessage().contains("agree"));
        verifyNoInteractions(reader);
    }

    @Test
    void readingRefusesAnEmptyFile() {
        // Act and Assert
        assertThrows(IllegalArgumentException.class, () -> service.readAudit(new byte[0], true));
        assertThrows(IllegalArgumentException.class, () -> service.readAudit(null, true));
        verifyNoInteractions(reader);
    }

    @Test
    void readingRefusesAFileThatDoesNotStartWithThePdfMarker() {
        // Arrange
        byte[] notAPdf = "PK\u0003\u0004 a zip, not a pdf".getBytes(StandardCharsets.ISO_8859_1);

        // Act
        IllegalArgumentException error = assertThrows(IllegalArgumentException.class,
                () -> service.readAudit(notAPdf, true));

        // Assert
        assertTrue(error.getMessage().contains("not a PDF"));
        verifyNoInteractions(reader);
    }

    @Test
    void readingRefusesAFileThatIsTooShortToHaveTheMarker() {
        // Act and Assert
        assertThrows(IllegalArgumentException.class, () -> service.readAudit(new byte[] {'%', 'P'}, true));
    }

    @Test
    void readingRefusesAFileOverTenMegabytes() {
        // Arrange
        byte[] big = new byte[CompletedCourseService.MAX_PDF_BYTES + 1];
        System.arraycopy(FAKE_PDF, 0, big, 0, FAKE_PDF.length);

        // Act
        DegreeAuditException error = assertThrows(DegreeAuditException.class, () -> service.readAudit(big, true));

        // Assert
        assertEquals(DegreeAuditException.Kind.TOO_LARGE, error.kind());
        verifyNoInteractions(reader);
    }

    @Test
    void aDocumentThatIsNotADegreeAuditIsRefused() {
        // Arrange
        when(reader.read(FAKE_PDF)).thenReturn(new AuditReading(false, List.of()));

        // Act
        DegreeAuditException error = assertThrows(DegreeAuditException.class, () -> service.readAudit(FAKE_PDF, true));

        // Assert
        assertEquals(DegreeAuditException.Kind.NOT_AN_AUDIT, error.kind());
        assertEquals("That file does not look like a Tulane degree audit.", error.getMessage());
    }

    @Test
    void aReaderFailureReachesTheCaller() {
        // Arrange
        when(reader.read(FAKE_PDF)).thenThrow(DegreeAuditException.notSetUp());

        // Act
        DegreeAuditException error = assertThrows(DegreeAuditException.class, () -> service.readAudit(FAKE_PDF, true));

        // Assert
        assertEquals(DegreeAuditException.Kind.NOT_SET_UP, error.kind());
    }

    @Test
    void aReadingIsTidiedAndNothingIsSaved() {
        // Arrange
        when(reader.read(FAKE_PDF)).thenReturn(new AuditReading(true, List.of(
                course(" acct2010 ", " Fall 2024 ", "  ", 3, "completed"),
                course("math-1210", "", " A- ", 4, "SOMETHING"),
                course("CMPS 2300", "Spring 2025", "P", 3, "TRANSFER"),
                course("NOT A CODE", "Fall 2024", "A", 3, "COMPLETED"),
                course("ECON 1010", "Fall 2024", "A", 99, "COMPLETED"),
                new AuditCourse(null, "No code", "Fall 2024", "A", 3, "COMPLETED"),
                new AuditCourse("HIST 1000", null, "Fall 2024", "A", 3, "COMPLETED"),
                course("HIST 2000", "Fall 2024", "A", 3, null))));

        // Act
        List<AuditCourse> result = service.readAudit(FAKE_PDF, true);

        // Assert
        assertEquals(4, result.size());
        assertEquals(new AuditCourse("ACCT 2010", "Title of  acct2010", "Fall 2024", null, 3, "COMPLETED"),
                result.get(0));
        assertEquals("MATH 1210", result.get(1).code());
        assertEquals("Unknown term", result.get(1).term());
        assertEquals("A-", result.get(1).grade());
        assertEquals("COMPLETED", result.get(1).status());
        assertEquals("TRANSFER", result.get(2).status());
        assertEquals("HIST 2000", result.get(3).code());
        assertEquals("COMPLETED", result.get(3).status());
        verifyNoInteractions(courses);
    }

    @Test
    void replacingDeletesTheOldListThenSavesTheNewOneForTheStudent() {
        // Arrange
        User student = new User("a@tulane.edu", null, "STUDENT", "Alex");
        when(users.findById(7L)).thenReturn(Optional.of(student));
        when(catalog.findCodes(any())).thenReturn(List.of("ACCT 2010"));

        // Act
        List<CompletedCourseEntry> saved = service.replace(7L, List.of(
                course("ACCT 2010", "Fall 2024", "A", 3, "COMPLETED"),
                course(" PHIL 1010 ", " Fall 2023 ", " ", 3, "IN_PROGRESS")));

        // Assert
        var order = inOrder(courses);
        order.verify(courses).deleteForUser(7L);
        @SuppressWarnings("unchecked")
        ArgumentCaptor<Iterable<CompletedCourse>> captor = ArgumentCaptor.forClass(Iterable.class);
        order.verify(courses).saveAll(captor.capture());
        List<CompletedCourse> rows = new java.util.ArrayList<>();
        captor.getValue().forEach(rows::add);
        assertEquals(2, rows.size());
        assertEquals(student, rows.get(0).getUser());
        assertEquals("PHIL 1010", rows.get(1).getCode());
        assertNull(rows.get(1).getGrade());
        assertEquals(2, saved.size());
        assertTrue(saved.get(0).inCatalogue());
        assertFalse(saved.get(1).inCatalogue());
    }

    @Test
    void anEmptyListClearsTheSavedCourses() {
        // Arrange
        when(users.findById(7L)).thenReturn(Optional.of(new User("a@tulane.edu", null, "STUDENT", "Alex")));

        // Act
        List<CompletedCourseEntry> saved = service.replace(7L, List.of());

        // Assert
        verify(courses).deleteForUser(7L);
        assertTrue(saved.isEmpty());
        verifyNoInteractions(catalog);
    }

    @Test
    void replacingRefusesBadEntriesWithoutTouchingTheSavedList() {
        // Arrange
        List<List<AuditCourse>> bad = List.of(
                List.of(course("acct 2010", "Fall 2024", "A", 3, "COMPLETED")),
                List.of(course("AC 2010", "Fall 2024", "A", 3, "COMPLETED")),
                List.of(course("ACCT 201", "Fall 2024", "A", 3, "COMPLETED")),
                List.of(course("ACCT 2010", " ", "A", 3, "COMPLETED")),
                List.of(course("ACCT 2010", "Fall 2024", "A", 12.5, "COMPLETED")),
                List.of(course("ACCT 2010", "Fall 2024", "A", -1, "COMPLETED")),
                List.of(course("ACCT 2010", "Fall 2024", "A", Double.NaN, "COMPLETED")),
                List.of(course("ACCT 2010", "Fall 2024", "A", 3, "DONE")),
                List.of(course("ACCT 2010", "Fall 2024", "A", 3, null)),
                List.of(course("ACCT 2010", "Fall 2024", "ABCDEFGHIJK", 3, "COMPLETED")),
                List.of(new AuditCourse("ACCT 2010", " ", "Fall 2024", "A", 3, "COMPLETED")),
                List.of(new AuditCourse("ACCT 2010", "x".repeat(201), "Fall 2024", "A", 3, "COMPLETED")),
                Collections.singletonList(null));

        for (List<AuditCourse> list : bad) {
            // Act and Assert
            assertThrows(IllegalArgumentException.class, () -> service.replace(7L, list), list.toString());
        }
        verify(courses, never()).deleteForUser(any());
        verify(courses, never()).saveAll(any());
    }

    @Test
    void replacingNamesTheOffendingCourse() {
        // Act
        IllegalArgumentException error = assertThrows(IllegalArgumentException.class, () -> service.replace(7L, List.of(
                course("ACCT 2010", "Fall 2024", "A", 3, "COMPLETED"),
                course("bad", "Fall 2024", "A", 3, "COMPLETED"))));

        // Assert
        assertEquals("Course 2: the code must look like ACCT 2010.", error.getMessage());
    }

    @Test
    void replacingRefusesNullAndMoreThanTwoHundredCourses() {
        // Arrange
        List<AuditCourse> tooMany = java.util.Collections.nCopies(201,
                course("ACCT 2010", "Fall 2024", "A", 3, "COMPLETED"));

        // Act and Assert
        assertThrows(IllegalArgumentException.class, () -> service.replace(7L, null));
        assertThrows(IllegalArgumentException.class, () -> service.replace(7L, tooMany));
    }

    @Test
    void replacingForAnUnknownAccountIsNotFound() {
        // Arrange
        when(users.findById(7L)).thenReturn(Optional.empty());

        // Act and Assert
        assertThrows(NoSuchElementException.class,
                () -> service.replace(7L, List.of(course("ACCT 2010", "Fall 2024", "A", 3, "COMPLETED"))));
        verify(courses, never()).deleteForUser(any());
    }

    @Test
    void mineFlagsWhichCodesAreInTheCatalogueAndKeepsThoseThatAreNot() {
        // Arrange
        User student = new User("a@tulane.edu", null, "STUDENT", "Alex");
        when(courses.findForUser(7L)).thenReturn(List.of(
                new CompletedCourse(student, "TEST 1000", "In catalogue", "Fall 2024", "A", 3, "COMPLETED"),
                new CompletedCourse(student, "OLDX 1000", "Not any more", "Fall 2021", null, 3, "COMPLETED")));
        when(catalog.findCodes(List.of("TEST 1000", "OLDX 1000"))).thenReturn(List.of("TEST 1000"));

        // Act
        List<CompletedCourseEntry> mine = service.mine(7L);

        // Assert
        assertEquals(2, mine.size());
        assertTrue(mine.get(0).inCatalogue());
        assertFalse(mine.get(1).inCatalogue());
        assertEquals("OLDX 1000", mine.get(1).code());
    }

    @Test
    void mineIsEmptyBeforeAnythingIsSaved() {
        // Arrange
        when(courses.findForUser(7L)).thenReturn(List.of());

        // Act and Assert
        assertTrue(service.mine(7L).isEmpty());
    }
}
