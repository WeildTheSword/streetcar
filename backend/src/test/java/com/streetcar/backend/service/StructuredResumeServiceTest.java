package com.streetcar.backend.service;

import com.streetcar.backend.model.AuthenticatedUser;
import com.streetcar.backend.model.ResumeBullet;
import com.streetcar.backend.model.ResumeEntryItem;
import com.streetcar.backend.model.ResumeHeader;
import com.streetcar.backend.model.ResumeReading;
import com.streetcar.backend.model.ResumeSection;
import com.streetcar.backend.model.StructuredResume;
import com.streetcar.backend.model.StudentResume;
import com.streetcar.backend.model.User;
import com.streetcar.backend.repository.ChatParticipantRepository;
import com.streetcar.backend.repository.ConversationRepository;
import com.streetcar.backend.repository.StudentResumeRepository;
import com.streetcar.backend.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.test.util.ReflectionTestUtils;

import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.util.List;
import java.util.NoSuchElementException;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class StructuredResumeServiceTest {
    private static final Clock CLOCK = Clock.fixed(Instant.parse("2026-12-07T15:00:00Z"), ZoneId.of("UTC"));
    private static final byte[] PDF = "%PDF-1.7 synthetic test bytes".getBytes(StandardCharsets.US_ASCII);
    private static final ResumeReading READING = ClaudeResumeReaderFixtures.READING;

    private ResumeReader reader;
    private StudentResumeRepository stored;
    private UserRepository users;
    private ConversationRepository conversations;
    private ChatParticipantRepository chatParticipants;
    private StructuredResumeService service;
    private User morgan;

    @BeforeEach
    void setUp() {
        reader = mock(ResumeReader.class);
        stored = mock(StudentResumeRepository.class);
        users = mock(UserRepository.class);
        conversations = mock(ConversationRepository.class);
        chatParticipants = mock(ChatParticipantRepository.class);
        service = new StructuredResumeService(reader, stored, users, conversations, chatParticipants, CLOCK);
        morgan = new User("morgan@tulane.edu", "x", "STUDENT", "Morgan Thibodaux");
        ReflectionTestUtils.setField(morgan, "id", 5L);
    }

    @Test
    void readingNeedsConsentAPdfAndASizeUnderTheLimit() {
        // Act and Assert
        assertEquals("Please agree to send your resume to be read before uploading it.",
                assertThrows(IllegalArgumentException.class, () -> service.read(PDF, false)).getMessage());
        assertEquals("Choose a PDF of your resume.",
                assertThrows(IllegalArgumentException.class, () -> service.read(new byte[0], true)).getMessage());
        assertEquals("That file is not a PDF. Save your resume as a PDF and try again.",
                assertThrows(IllegalArgumentException.class,
                        () -> service.read("<html>".getBytes(StandardCharsets.UTF_8), true)).getMessage());
        assertEquals(DegreeAuditException.Kind.TOO_LARGE, assertThrows(DegreeAuditException.class,
                () -> service.read(new byte[CompletedCourseService.MAX_PDF_BYTES + 1], true)).kind());
        verify(reader, never()).read(any());
    }

    @Test
    void aFileThatIsNotAResumeIsRefusedInResumeWords() {
        // Arrange
        when(reader.read(PDF)).thenReturn(new ResumeReading(false, null, List.of()));

        // Act
        DegreeAuditException error = assertThrows(DegreeAuditException.class, () -> service.read(PDF, true));

        // Assert
        assertEquals(DegreeAuditException.Kind.NOT_AN_AUDIT, error.kind());
        assertEquals("That file does not look like a resume.", error.getMessage());
    }

    @Test
    void aReaderFailureNamesTheResume() {
        // Arrange
        when(reader.read(PDF)).thenThrow(DegreeAuditException.notSetUp());

        // Act
        DegreeAuditException error = assertThrows(DegreeAuditException.class, () -> service.read(PDF, true));

        // Assert
        assertEquals("Reading resumes is not set up on this server.", error.getMessage());
    }

    @Test
    void readingKeepsTheWordingVerbatimAndFillsGaps() {
        // Arrange
        ResumeReading raw = new ResumeReading(true, null, List.of(
                new ResumeSection("Experience", List.of(new ResumeEntryItem(null, "Sample Bank", null, null,
                        "Jun 2026 – Aug 2026", List.of(new ResumeBullet("Built", " a model. "))))),
                new ResumeSection("Skills", null)));
        when(reader.read(PDF)).thenReturn(raw);

        // Act
        ResumeReading read = service.read(PDF, true);

        // Assert
        assertEquals("", read.header().name());
        assertEquals(2, read.sections().size());
        ResumeEntryItem entry = read.sections().get(0).entries().get(0);
        assertEquals("Jun 2026 – Aug 2026", entry.dates());
        assertEquals("", entry.role());
        assertEquals(" a model. ", entry.bullets().get(0).rest());
        assertTrue(read.sections().get(1).entries().isEmpty());
    }

    @Test
    void savingStoresTheReadingAsJsonWithoutThePdfAndReturnsIt() {
        // Arrange
        when(reader.read(PDF)).thenReturn(READING);
        when(users.findById(5L)).thenReturn(Optional.of(morgan));
        ArgumentCaptor<StudentResume> saved = ArgumentCaptor.forClass(StudentResume.class);
        when(stored.save(saved.capture())).thenAnswer(call -> call.getArgument(0));

        // Act
        StructuredResume result = service.readAndSave(5, PDF, true, "My Resume.pdf");

        // Assert
        assertEquals("Sample Student", result.header().name());
        assertEquals("My Resume.pdf", result.fileName());
        assertEquals(OffsetDateTime.parse("2026-12-07T15:00:00Z"), result.updatedAt());
        assertTrue(saved.getValue().getData().contains("Sample Bank"));
        assertTrue(saved.getValue().getData().contains("Jun 2026 – Aug 2026"));
        assertEquals(5L, saved.getValue().getUserId());
    }

    @Test
    void savingForAnUnknownAccountFails() {
        // Arrange
        when(reader.read(PDF)).thenReturn(READING);
        when(users.findById(9L)).thenReturn(Optional.empty());

        // Act and Assert
        assertThrows(NoSuchElementException.class, () -> service.readAndSave(9, PDF, true, "r.pdf"));
        verify(stored, never()).save(any());
    }

    @Test
    void findRoundTripsWhatWasStoredAndClearDeletes() {
        // Arrange
        when(reader.read(PDF)).thenReturn(READING);
        when(users.findById(5L)).thenReturn(Optional.of(morgan));
        ArgumentCaptor<StudentResume> saved = ArgumentCaptor.forClass(StudentResume.class);
        when(stored.save(saved.capture())).thenAnswer(call -> call.getArgument(0));
        service.readAndSave(5, PDF, true, "r.pdf");
        when(stored.findById(5L)).thenReturn(Optional.of(saved.getValue()));
        when(stored.findById(6L)).thenReturn(Optional.empty());

        // Act
        Optional<StructuredResume> found = service.find(5);
        service.clear(5);

        // Assert
        assertEquals(READING.sections(), found.orElseThrow().sections());
        assertTrue(service.find(6).isEmpty());
        verify(stored).deleteById(5L);
    }

    @Test
    void aStoredRowThatCannotBeParsedIsTreatedAsNone() {
        // Arrange
        when(stored.findById(5L)).thenReturn(Optional.of(
                new StudentResume(5L, "{not json", "r.pdf", OffsetDateTime.now(CLOCK))));

        // Act and Assert
        assertTrue(service.find(5).isEmpty());
    }

    @Test
    void aStudentMayOpenOnlyTheirOwnResume() {
        // Arrange
        when(stored.findById(5L)).thenReturn(Optional.empty());

        // Act and Assert
        assertTrue(service.forViewer(new AuthenticatedUser(5, "STUDENT"), 5).isEmpty());
        assertThrows(AccessDeniedException.class, () -> service.forViewer(new AuthenticatedUser(6, "STUDENT"), 5));
    }

    @Test
    void anAdvisorMayOpenAnyStudentsButNotANonStudents() {
        // Arrange
        when(users.findById(5L)).thenReturn(Optional.of(morgan));
        when(users.findById(7L)).thenReturn(Optional.of(new User("a@x.edu", "x", "ADVISOR", "Bill")));
        when(users.findById(8L)).thenReturn(Optional.empty());
        when(stored.findById(5L)).thenReturn(Optional.empty());

        // Act and Assert
        assertTrue(service.forViewer(new AuthenticatedUser(1, "ADVISOR"), 5).isEmpty());
        assertThrows(NoSuchElementException.class, () -> service.forViewer(new AuthenticatedUser(1, "ADVISOR"), 7));
        assertThrows(NoSuchElementException.class, () -> service.forViewer(new AuthenticatedUser(1, "ADVISOR"), 8));
    }

    @Test
    void anAlumnusMayOpenOnlyAStudentWhoHasAConversationWithThem() {
        // Arrange
        when(conversations.existsByStudentIdAndAlumnusId(5L, 20L)).thenReturn(true);
        when(conversations.existsByStudentIdAndAlumnusId(5L, 21L)).thenReturn(false);
        when(stored.findById(5L)).thenReturn(Optional.empty());

        // Act and Assert
        assertTrue(service.forViewer(new AuthenticatedUser(20, "ALUMNI"), 5).isEmpty());
        assertThrows(AccessDeniedException.class, () -> service.forViewer(new AuthenticatedUser(21, "ALUMNI"), 5));
    }

    @Test
    void anAlumnusMayOpenAStudentWhoWroteToThemInChatWithNoOlderConversation() {
        // Arrange
        when(conversations.existsByStudentIdAndAlumnusId(5L, 20L)).thenReturn(false);
        when(chatParticipants.studentsWhoWroteTo(20L)).thenReturn(List.of(4L, 5L));
        when(stored.findById(5L)).thenReturn(Optional.empty());

        // Act
        Optional<StructuredResume> resume = service.forViewer(new AuthenticatedUser(20, "ALUMNI"), 5);

        // Assert
        assertTrue(resume.isEmpty());
    }

    @Test
    void anAlumnusWithNeitherKindOfConversationIsRefused() {
        // Arrange
        when(conversations.existsByStudentIdAndAlumnusId(5L, 21L)).thenReturn(false);
        when(chatParticipants.studentsWhoWroteTo(21L)).thenReturn(List.of(6L));

        // Act and Assert
        assertThrows(AccessDeniedException.class, () -> service.forViewer(new AuthenticatedUser(21, "ALUMNI"), 5));
    }

    @Test
    void anyOtherRoleIsRefused() {
        assertThrows(AccessDeniedException.class, () -> service.forViewer(new AuthenticatedUser(1, "VISITOR"), 5));
    }
}
