package com.streetcar.backend.service;

import com.streetcar.backend.model.AlumniConversation;
import com.streetcar.backend.model.ApplicationEntry;
import com.streetcar.backend.model.AppointmentEntry;
import com.streetcar.backend.model.Concern;
import com.streetcar.backend.model.ResumeEntry;
import com.streetcar.backend.model.StudentAccount;
import com.streetcar.backend.model.StudentProfile;
import com.streetcar.backend.model.StudentSummary;
import com.streetcar.backend.model.Submission;
import com.streetcar.backend.model.User;
import com.streetcar.backend.repository.StudentProfileRepository;
import com.streetcar.backend.repository.StudentResumeRepository;
import com.streetcar.backend.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.data.domain.Sort;
import org.springframework.test.util.ReflectionTestUtils;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.NoSuchElementException;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class StudentDirectoryServiceTest {
    private static final Sort BY_NAME = Sort.by("displayName", "id");

    private UserRepository users;
    private StudentProfileRepository profiles;
    private AlumniService alumni;
    private AppointmentService appointments;
    private ApplicationService applications;
    private ResumeService resumes;
    private StudentResumeRepository structuredResumes;
    private ConcernService concerns;
    private StudentDirectoryService service;

    @BeforeEach
    void setUp() {
        users = mock(UserRepository.class);
        profiles = mock(StudentProfileRepository.class);
        alumni = mock(AlumniService.class);
        appointments = mock(AppointmentService.class);
        applications = mock(ApplicationService.class);
        resumes = mock(ResumeService.class);
        concerns = mock(ConcernService.class);
        structuredResumes = mock(StudentResumeRepository.class);
        service = new StudentDirectoryService(users, profiles, alumni, appointments, applications, resumes,
                structuredResumes, concerns);
    }

    private static User user(long id, String role, String name, Submission... submissions) {
        User user = new User(name.toLowerCase().replace(' ', '.') + "@tulane.edu", "not-a-real-hash", role, name);
        ReflectionTestUtils.setField(user, "id", id);
        ReflectionTestUtils.setField(user, "submissions", List.of(submissions));
        return user;
    }

    private static Submission submission(long id, String major) {
        return new Submission(id, new BigDecimal("3.20"), "CMPS 1500", major, "Analyst",
                OffsetDateTime.parse("2026-11-17T12:00:00Z"));
    }

    @Test
    void listStudentsReturnsEveryStudentAccountWithItsSubmissionCount() {
        // Arrange
        when(users.findByRole("STUDENT", BY_NAME)).thenReturn(List.of(
                user(4, "STUDENT", "Chris Boudreaux", submission(9, "Finance"), submission(8, "Economics")),
                user(2, "STUDENT", "Morgan Thibodaux")));

        // Act
        List<StudentSummary> students = service.listStudents();

        // Assert
        assertEquals(List.of(
                new StudentSummary(4, "Chris Boudreaux", "chris.boudreaux@tulane.edu", 2),
                new StudentSummary(2, "Morgan Thibodaux", "morgan.thibodaux@tulane.edu", 0)), students);
    }

    @Test
    void getStudentReturnsTheAccountWithItsSubmissions() {
        // Arrange
        Submission newest = submission(9, "Finance");
        Submission older = submission(8, "Economics");
        User chrisUser = user(4, "STUDENT", "Chris Boudreaux", newest, older);
        when(users.findById(4L)).thenReturn(Optional.of(chrisUser));
        when(profiles.findById(4L)).thenReturn(Optional.of(new StudentProfile(chrisUser, "Junior")));
        AlumniConversation thread = new AlumniConversation("AC", "Anna Chen", "Freeman '22 · VP", "Hi", null,
                "reply", "Replied", "New York, NY", "1h", false, null);
        AppointmentEntry session = new AppointmentEntry(10, 4, "Chris Boudreaux", "CB",
                OffsetDateTime.parse("2026-11-17T17:30:00Z"), List.of("First session"), null, null);
        when(alumni.conversationsFor(4)).thenReturn(List.of(thread));
        when(appointments.forStudent(4)).thenReturn(List.of(session));
        ApplicationEntry goldman = new ApplicationEntry(7, "Goldman Sachs", "IB Summer Analyst", "interview",
                LocalDate.parse("2026-11-01"), null, OffsetDateTime.parse("2026-11-01T16:00:00Z"));
        ResumeEntry resume = new ResumeEntry("Finance + CS", "Junior", "Fund analyst", "Excel",
                OffsetDateTime.parse("2026-11-10T16:00:00Z"));
        when(applications.forStudent(4)).thenReturn(List.of(goldman));
        when(resumes.find(4)).thenReturn(Optional.of(resume));
        Concern worry = new Concern("The technical screen", "I froze on my last mock.", "rose");
        when(concerns.forStudent(4)).thenReturn(List.of(worry));
        when(structuredResumes.existsById(4L)).thenReturn(true);

        // Act
        StudentAccount chris = service.getStudent(4);

        // Assert
        assertEquals(4, chris.id());
        assertEquals("Chris Boudreaux", chris.name());
        assertEquals("chris.boudreaux@tulane.edu", chris.email());
        assertEquals("Junior", chris.classYear());
        assertEquals(List.of(newest, older), chris.submissions());
        assertEquals(List.of(thread), chris.conversations());
        assertEquals(List.of(session), chris.appointments());
        assertEquals(List.of(goldman), chris.applications());
        assertEquals(resume, chris.resume());
        assertEquals(List.of(worry), chris.concerns());
        assertEquals(true, chris.hasResume());
    }

    @Test
    void getStudentWithoutAResumeSendsNull() {
        // Arrange
        when(users.findById(4L)).thenReturn(Optional.of(user(4, "STUDENT", "Chris Boudreaux")));
        when(profiles.findById(4L)).thenReturn(Optional.empty());
        when(resumes.find(4)).thenReturn(Optional.empty());

        // Act
        StudentAccount chris = service.getStudent(4);

        // Assert
        assertNull(chris.resume());
        assertEquals(false, chris.hasResume());
        assertNull(chris.classYear());
        assertEquals(List.of(), chris.applications());
        assertEquals(List.of(), chris.concerns());
    }

    @Test
    void getStudentTreatsAnAdvisorAccountAsNotFound() {
        // Arrange
        when(users.findById(3L)).thenReturn(Optional.of(user(3, "ADVISOR", "Bill Hudlow")));

        // Act and Assert
        assertThrows(NoSuchElementException.class, () -> service.getStudent(3));
    }

    @Test
    void getStudentThrowsWhenTheAccountDoesNotExist() {
        // Arrange
        when(users.findById(99L)).thenReturn(Optional.empty());

        // Act and Assert
        assertThrows(NoSuchElementException.class, () -> service.getStudent(99));
    }
}
