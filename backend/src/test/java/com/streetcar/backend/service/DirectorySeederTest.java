package com.streetcar.backend.service;

import com.streetcar.backend.model.JobApplication;
import com.streetcar.backend.model.Submission;
import com.streetcar.backend.model.User;
import com.streetcar.backend.repository.AlumniProfileRepository;
import com.streetcar.backend.repository.ConversationRepository;
import com.streetcar.backend.repository.JobApplicationRepository;
import com.streetcar.backend.repository.StudentProfileRepository;
import com.streetcar.backend.repository.SubmissionRepository;
import com.streetcar.backend.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.test.util.ReflectionTestUtils;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class DirectorySeederTest {
    private static final Clock CLOCK = Clock.fixed(Instant.parse("2026-11-17T15:00:00Z"), ZoneId.of("America/Chicago"));
    private static final List<String> DEMO_ACCOUNTS =
            List.of("morgan@tulane.edu", "bill.hudlow@tulane.edu", "sarah.kim@alumni.tulane.edu");

    private UserRepository users;
    private AlumniProfileRepository alumniProfiles;
    private StudentProfileRepository studentProfiles;
    private SubmissionRepository submissions;
    private ConversationRepository conversations;
    private JobApplicationRepository applications;
    private DirectorySeeder seeder;

    /** The users table, by email, so lookups see what the seeder saved. */
    private final Map<String, User> accounts = new HashMap<>();
    private long nextId = 1;

    @BeforeEach
    void setUp() {
        users = mock(UserRepository.class);
        alumniProfiles = mock(AlumniProfileRepository.class);
        studentProfiles = mock(StudentProfileRepository.class);
        submissions = mock(SubmissionRepository.class);
        conversations = mock(ConversationRepository.class);
        applications = mock(JobApplicationRepository.class);
        when(users.findByEmail(anyString())).thenAnswer(call -> Optional.ofNullable(accounts.get(call.<String>getArgument(0))));
        when(users.save(any(User.class))).thenAnswer(call -> store(call.getArgument(0)));
        seeder = new DirectorySeeder(users, alumniProfiles, studentProfiles, submissions, conversations,
                applications, CLOCK);
    }

    private User store(User user) {
        ReflectionTestUtils.setField(user, "id", nextId++);
        accounts.put(user.getEmail(), user);
        return user;
    }

    private User existing(String email, String role, String name) {
        return store(new User(email, null, role, name));
    }

    @Test
    void anEmptyDatabaseGetsTheWholeDirectory() {
        // Act
        seeder.ensureDirectory();

        // Assert
        int alumni = DirectorySeedData.ALUMNI.size();
        int students = DirectorySeedData.STUDENTS.size();
        verify(users, times(alumni + students)).save(any(User.class));
        verify(alumniProfiles, times(alumni)).save(any());
        verify(studentProfiles, times(students)).save(any());
        verify(submissions, times(students)).save(any(Submission.class));
        verify(conversations, times(DirectorySeedData.CONVERSATIONS.size())).save(any());
        assertEquals("ALUMNI", accounts.get("rahul.patel@tulane.edu").getRole());
        assertEquals("STUDENT", accounts.get("alex.park@tulane.edu").getRole());
        ArgumentCaptor<JobApplication> applied = ArgumentCaptor.forClass(JobApplication.class);
        verify(applications, times(DirectorySeedData.APPLICATIONS.size())).save(applied.capture());
        JobApplication mckinsey = applied.getAllValues().stream()
                .filter(a -> a.getCompany().equals("McKinsey")).findFirst().orElseThrow();
        assertEquals("offer", mckinsey.getStatus());
        assertEquals(LocalDate.parse("2026-10-10"), mckinsey.getAppliedOn());
        assertEquals(accounts.get("jasmine.okoye@tulane.edu"), mckinsey.getStudent());
    }

    /** The sign-in is SupabaseAccountLinker's job: the seeder stores no password and no Supabase id. */
    @Test
    void theSeederKeepsNoPasswordAndLeavesTheSignInToTheLinker() {
        // Act
        seeder.ensureDirectory();

        // Assert
        assertEquals(DirectorySeedData.emails().size(), accounts.size());
        for (User seeded : accounts.values()) {
            assertNull(seeded.getPasswordHash(), seeded.getEmail());
            assertNull(seeded.getSupabaseId(), seeded.getEmail());
        }
    }

    @Test
    void theDemoAccountsOfDemoMdAreNeverSeeded() {
        // Act
        seeder.ensureDirectory();

        // Assert
        assertEquals(List.of(), DEMO_ACCOUNTS.stream().filter(accounts::containsKey).toList());
        assertEquals(List.of(), DEMO_ACCOUNTS.stream().filter(DirectorySeedData.emails()::contains).toList());
    }

    @Test
    void diegoGetsNoApplications() {
        // Act
        List<String> applicants = DirectorySeedData.APPLICATIONS.stream()
                .map(DirectorySeedData.SeedApplication::studentEmail).distinct().toList();

        // Assert
        assertEquals(false, applicants.contains("diego.ramirez@tulane.edu"));
    }

    @Test
    void whatAlreadyExistsIsLeftAlone() {
        // Arrange
        DirectorySeedData.ALUMNI.forEach(a -> existing(a.email(), "ALUMNI", a.name()));
        DirectorySeedData.STUDENTS.forEach(s -> {
            User student = existing(s.email(), "STUDENT", s.name());
            ReflectionTestUtils.setField(student, "submissions", List.of(
                    new Submission(1L, new BigDecimal("3.00"), "CMPS 1500", "CS", "SWE", null)));
        });
        when(alumniProfiles.existsById(anyLong())).thenReturn(true);
        when(studentProfiles.existsById(anyLong())).thenReturn(true);
        when(conversations.existsByStudentIdAndAlumnusId(anyLong(), anyLong())).thenReturn(true);
        when(applications.existsByStudentId(anyLong())).thenReturn(true);

        // Act
        seeder.ensureDirectory();

        // Assert
        verify(users, never()).save(any());
        verify(alumniProfiles, never()).save(any());
        verify(studentProfiles, never()).save(any());
        verify(submissions, never()).save(any());
        verify(conversations, never()).save(any());
        verify(applications, never()).save(any());
    }

    @Test
    void theResetKeepsEverySeededAccount() {
        // Act
        List<String> emails = DirectorySeedData.emails();

        // Assert
        assertEquals(DirectorySeedData.ALUMNI.size() + DirectorySeedData.STUDENTS.size(), emails.size());
        assertEquals(true, emails.contains("rahul.patel@tulane.edu"));
    }

    @Test
    void everySeededPersonSignsInWithATulaneEduAddress() {
        // Act
        List<String> emails = DirectorySeedData.emails();

        // Assert
        assertEquals(List.of(), emails.stream().filter(email -> !email.endsWith("@tulane.edu")).toList());
    }
}
