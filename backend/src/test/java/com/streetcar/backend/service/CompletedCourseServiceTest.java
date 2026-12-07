package com.streetcar.backend.service;

import com.streetcar.backend.model.AuditCourse;
import com.streetcar.backend.model.AuditReading;
import com.streetcar.backend.model.CompletedCourse;
import com.streetcar.backend.model.CompletedCourseEntry;
import com.streetcar.backend.model.DegreeAuditResult;
import com.streetcar.backend.model.TermTotals;
import com.streetcar.backend.model.TranscriptTerm;
import com.streetcar.backend.model.TransferCredit;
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
    private InProgressScheduleService inProgress;
    private CompletedCourseService service;

    @BeforeEach
    void setUp() {
        reader = mock(DegreeAuditReader.class);
        courses = mock(CompletedCourseRepository.class);
        catalog = mock(CatalogRepository.class);
        users = mock(UserRepository.class);
        inProgress = mock(InProgressScheduleService.class);
        service = new CompletedCourseService(reader, courses, catalog, users, inProgress);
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
    void replacingHandsTheCleanListToTheScheduleSoCurrentCoursesLandOnIt() {
        // Arrange
        when(users.findById(7L)).thenReturn(Optional.of(new User("a@tulane.edu", null, "STUDENT", "Alex")));
        when(catalog.findCodes(any())).thenReturn(List.of());

        // Act
        service.replace(7L, List.of(course("CMPS 3300", " 2026 Fall ", null, 3, "IN_PROGRESS")));

        // Assert
        verify(inProgress).addCurrentTerm(7L, List.of(
                new AuditCourse("CMPS 3300", "Title of CMPS 3300", "2026 Fall", null, 3, "IN_PROGRESS")));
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

    @Test
    void aTranscriptIsReadIntoTheSameShapeAsAnAudit() {
        // Arrange
        when(reader.read(FAKE_PDF)).thenReturn(new AuditReading(true, List.of(
                course("FINE 3010", "Fall 2024", "A", 3, "COMPLETED"),
                course("CMPS2200", "Spring 2025", null, 4, "IN_PROGRESS"))));

        // Act
        DegreeAuditResult result = service.readRecord(FAKE_PDF, true, AcademicRecord.TRANSCRIPT);

        // Assert
        assertEquals(List.of(
                new AuditCourse("FINE 3010", "Title of FINE 3010", "Fall 2024", "A", 3, "COMPLETED"),
                new AuditCourse("CMPS 2200", "Title of CMPS2200", "Spring 2025", null, 4, "IN_PROGRESS")),
                result.courses());
        assertEquals(List.of(), result.terms());
        verifyNoInteractions(courses);
    }

    @Test
    void aTranscriptsTermsKeepTheirNotesAndPrintedTotalsWithBlanksAsNull() {
        // Arrange: invented sample data in the shape of a transcript
        TermTotals current = new TermTotals(true, 15, 15, 51, 3.4);
        TermTotals cumulative = new TermTotals(true, 30, 30, 99, 3.3);
        when(reader.read(FAKE_PDF)).thenReturn(new AuditReading(true,
                List.of(new AuditCourse("test-1000", "A sample course", "2023 Fall", "A-", 3, "COMPLETED", 11.01)),
                java.util.Arrays.asList(
                        new TranscriptTerm(" 2023 Fall ", true, "  School of Sample Studies, BS  ", "",
                                java.util.Arrays.asList(new TransferCredit(" Sample College ", 6),
                                        new TransferCredit(" ", 3), new TransferCredit("Too Many", 900), null),
                                current, cumulative),
                        new TranscriptTerm("2024 Spring", false, "", " ", null, TermTotals.NONE, cumulative),
                        new TranscriptTerm(" ", false, "", "", List.of(), current, cumulative),
                        null)));

        // Act
        DegreeAuditResult result = service.readRecord(FAKE_PDF, true, AcademicRecord.TRANSCRIPT);

        // Assert
        assertEquals(new AuditCourse("TEST 1000", "A sample course", "2023 Fall", "A-", 3, "COMPLETED", 11.01),
                result.courses().get(0));
        assertEquals(List.of(
                new TranscriptTerm("2023 Fall", true, "School of Sample Studies, BS", null,
                        List.of(new TransferCredit("Sample College", 6)), current, cumulative),
                new TranscriptTerm("2024 Spring", false, null, null, List.of(), null, cumulative)), result.terms());
    }

    @Test
    void printedTotalsThatCannotBeRightAreLeftOut() {
        // Arrange
        TermTotals impossibleGpa = new TermTotals(true, 15, 15, 70, 4.6);
        TermTotals negative = new TermTotals(true, -1, 15, 45, 3.0);
        when(reader.read(FAKE_PDF)).thenReturn(new AuditReading(true, List.of(),
                List.of(new TranscriptTerm("2023 Fall", false, "", "", List.of(), impossibleGpa, negative))));

        // Act
        TranscriptTerm term = service.readRecord(FAKE_PDF, true, AcademicRecord.TRANSCRIPT).terms().get(0);

        // Assert
        assertNull(term.current());
        assertNull(term.cumulative());
    }

    @Test
    void aReadingWithNoTermListAtAllGivesAnEmptyOne() {
        // Arrange
        when(reader.read(FAKE_PDF)).thenReturn(new AuditReading(true,
                List.of(course("FINE 3010", "Fall 2024", "A", 3, "COMPLETED")), null));

        // Act
        DegreeAuditResult result = service.readRecord(FAKE_PDF, true, AcademicRecord.TRANSCRIPT);

        // Assert
        assertEquals(List.of(), result.terms());
        assertEquals(1, result.courses().size());
    }

    @Test
    void qualityPointsOutOfRangeAreLeftOut() {
        // Arrange
        when(reader.read(FAKE_PDF)).thenReturn(new AuditReading(true, List.of(
                new AuditCourse("TEST 1000", "A sample course", "2023 Fall", "A", 3, "COMPLETED", -2.0),
                new AuditCourse("TEST 2000", "A sample course", "2023 Fall", "A", 3, "COMPLETED", 999.0))));

        // Act
        List<AuditCourse> result = service.readRecord(FAKE_PDF, true, AcademicRecord.TRANSCRIPT).courses();

        // Assert
        assertNull(result.get(0).qualityPoints());
        assertNull(result.get(1).qualityPoints());
    }

    @Test
    void aTranscriptsChecksNameTheTranscript() {
        // Arrange
        byte[] notAPdf = "PK\u0003\u0004 a zip, not a pdf".getBytes(StandardCharsets.ISO_8859_1);

        // Act
        String noConsent = assertThrows(IllegalArgumentException.class,
                () -> service.readRecord(FAKE_PDF, false, AcademicRecord.TRANSCRIPT)).getMessage();
        String empty = assertThrows(IllegalArgumentException.class,
                () -> service.readRecord(new byte[0], true, AcademicRecord.TRANSCRIPT)).getMessage();
        String wrongType = assertThrows(IllegalArgumentException.class,
                () -> service.readRecord(notAPdf, true, AcademicRecord.TRANSCRIPT)).getMessage();

        // Assert
        assertEquals("Please agree to send your transcript to be read before uploading it.", noConsent);
        assertEquals("Choose a PDF of your unofficial transcript.", empty);
        assertEquals("That file is not a PDF. Save your unofficial transcript as a PDF and try again.", wrongType);
        verifyNoInteractions(reader);
    }

    @Test
    void aDocumentThatIsNotATranscriptIsRefusedByName() {
        // Arrange
        when(reader.read(FAKE_PDF)).thenReturn(new AuditReading(false, List.of()));

        // Act
        DegreeAuditException error = assertThrows(DegreeAuditException.class,
                () -> service.readRecord(FAKE_PDF, true, AcademicRecord.TRANSCRIPT));

        // Assert
        assertEquals(DegreeAuditException.Kind.NOT_AN_AUDIT, error.kind());
        assertEquals("That file does not look like a Tulane unofficial transcript.", error.getMessage());
    }

    @Test
    void aReaderFailureOnATranscriptKeepsItsKindAndNamesTheTranscript() {
        // Arrange
        when(reader.read(FAKE_PDF)).thenThrow(DegreeAuditException.notSetUp())
                .thenThrow(DegreeAuditException.unreadable());

        // Act
        DegreeAuditException notSetUp = assertThrows(DegreeAuditException.class,
                () -> service.readRecord(FAKE_PDF, true, AcademicRecord.TRANSCRIPT));
        DegreeAuditException unreadable = assertThrows(DegreeAuditException.class,
                () -> service.readRecord(FAKE_PDF, true, AcademicRecord.TRANSCRIPT));

        // Assert
        assertEquals(DegreeAuditException.Kind.NOT_SET_UP, notSetUp.kind());
        assertEquals("Reading transcripts is not set up on this server.", notSetUp.getMessage());
        assertEquals(DegreeAuditException.Kind.UNREADABLE, unreadable.kind());
        assertEquals("We could not read that transcript. Please try again in a moment.", unreadable.getMessage());
    }

    @Test
    void aDegreeAuditReadKeepsItsOwnWording() {
        // Arrange
        when(reader.read(FAKE_PDF)).thenThrow(DegreeAuditException.unreadable());

        // Act
        DegreeAuditException error = assertThrows(DegreeAuditException.class, () -> service.readAudit(FAKE_PDF, true));

        // Assert
        assertEquals("We could not read that audit. Please try again in a moment.", error.getMessage());
    }
}
