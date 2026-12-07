package com.streetcar.backend.service;

import com.streetcar.backend.model.ActionItem;
import com.streetcar.backend.model.AlumniConversation;
import com.streetcar.backend.model.AuthenticatedUser;
import com.streetcar.backend.model.Concern;
import com.streetcar.backend.model.RecommendedCourse;
import com.streetcar.backend.model.Student;
import com.streetcar.backend.model.User;
import com.streetcar.backend.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.springframework.test.util.ReflectionTestUtils;
import org.junit.jupiter.api.Test;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.ignoreStubs;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoMoreInteractions;
import static org.mockito.Mockito.when;

class StudentServiceTest {
    private UserRepository users;
    private static final AuthenticatedUser MORGAN = new AuthenticatedUser(1, "STUDENT");
    private static final AuthenticatedUser BILL = new AuthenticatedUser(3, "ADVISOR");

    private StudentService service;
    private AlumniService alumni;
    private RecommendedCourseService recommended;
    private WeeklyActionService weekly;
    private ConcernService concerns;

    @BeforeEach
    void setUp() {
        users = mock(UserRepository.class);
        when(users.findById(1L)).thenReturn(Optional.of(user(1, "Morgan A. Thibodaux", false)));
        alumni = mock(AlumniService.class);
        recommended = mock(RecommendedCourseService.class);
        when(recommended.fromCatalog(any())).thenAnswer(i -> i.getArgument(0));
        weekly = mock(WeeklyActionService.class);
        when(weekly.forStudent(anyLong())).thenReturn(List.of(new ActionItem("mine", "Mine", "d", "m", true)));
        concerns = mock(ConcernService.class);
        service = new StudentService(new CurrentProfiles(new DemoFixtures()), users, alumni, recommended, weekly,
                concerns);
    }

    private static User user(long id, String name, boolean onboarded) {
        User user = new User(name.toLowerCase().replace(' ', '.') + "@tulane.edu", null, "STUDENT", name);
        ReflectionTestUtils.setField(user, "id", id);
        if (onboarded) {
            ReflectionTestUtils.setField(user, "onboardedAt", OffsetDateTime.now());
        }
        return user;
    }

    @Test
    void aSignedInStudentSeesTheirOwnConversationsFromTheDatabase() {
        // Arrange
        AlumniConversation sarah = new AlumniConversation("SK", "Sarah Kim", "Freeman '16 · Goldman Sachs IBD",
                "Happy to chat", null, "reply", "Replied", "New York, NY", "12 min", true, null);
        when(alumni.conversationsFor(1)).thenReturn(List.of(sarah));

        // Act
        Student student = service.getStudent("morgan-thibodaux", MORGAN).orElseThrow();

        // Assert
        assertEquals(List.of(sarah), student.conversations());
    }

    @Test
    void aSignedInStudentSeesTheirOwnSavedConcernsNotTheFixtures() {
        // Arrange
        Concern mine = new Concern("Rent in New York", "I cannot make the numbers work yet.", "rose");
        when(concerns.forStudent(1)).thenReturn(List.of(mine));

        // Act
        Student student = service.getStudent("morgan-thibodaux", MORGAN).orElseThrow();

        // Assert
        assertEquals(List.of(mine), student.concerns());
    }

    @Test
    void aStudentWhoSavedNoConcernsSeesAnEmptyList() {
        // Arrange
        when(concerns.forStudent(1)).thenReturn(List.of());

        // Act
        Student student = service.getStudent("morgan-thibodaux", MORGAN).orElseThrow();

        // Assert
        assertTrue(student.concerns().isEmpty());
    }

    @Test
    void anAdvisorViewingTheDemoStudentSeesTheFixtureConcerns() {
        // Act
        Student student = service.getStudent("morgan-thibodaux", BILL).orElseThrow();

        // Assert
        assertEquals(4, student.concerns().size());
        verify(concerns, never()).forStudent(anyLong());
    }

    @Test
    void anAdvisorViewingTheStudentKeepsTheFixtureConversations() {
        // Act
        Student student = service.getStudent("morgan-thibodaux", BILL).orElseThrow();

        // Assert
        assertFalse(student.conversations().isEmpty());
    }

    @Test
    void getStudentReturnsDemoStudentById() {
        // Arrange
        String id = "morgan-thibodaux";

        // Act
        Optional<Student> student = service.getStudent(id, MORGAN);

        // Assert
        assertTrue(student.isPresent());
        assertEquals(id, student.get().id());
        assertFalse(student.get().transcript().isEmpty());
    }

    @Test
    void getStudentReturnsEmptyForUnknownId() {
        // Arrange
        String id = "nobody";

        // Act
        Optional<Student> student = service.getStudent(id, MORGAN);

        // Assert
        assertTrue(student.isEmpty());
    }

    @Test
    void completeFingerprintMarksOnlyTheSignedInAccount() {
        // Arrange
        String id = "morgan-thibodaux";

        // Act
        Optional<Student> student = service.completeFingerprint(id, MORGAN);

        // Assert
        assertTrue(student.isPresent());
        verify(users).markOnboarded(eq(1L), any(OffsetDateTime.class));
        verifyNoMoreInteractions(ignoreStubs(users));
    }

    @Test
    void completeFingerprintIgnoresUnknownId() {
        // Arrange
        String id = "nobody";

        // Act
        Optional<Student> student = service.completeFingerprint(id, MORGAN);

        // Assert
        assertTrue(student.isEmpty());
        verify(users, never()).markOnboarded(anyLong(), any());
    }

    @Test
    void anAdvisorCompletingTheFingerprintMarksNobody() {
        // Act
        service.completeFingerprint("morgan-thibodaux", BILL);

        // Assert
        verify(users, never()).markOnboarded(anyLong(), any());
    }

    @Test
    void eachStudentSeesTheirOwnNameAndOnboardingState() {
        // Arrange
        when(users.findById(2L)).thenReturn(Optional.of(user(2, "Jordan Lee", true)));

        // Act
        Student first = service.getStudent("morgan-thibodaux", MORGAN).orElseThrow();
        Student second = service.getStudent("morgan-thibodaux", new AuthenticatedUser(2, "STUDENT")).orElseThrow();

        // Assert
        assertEquals("Morgan A. Thibodaux", first.name());
        assertFalse(first.onboarded());
        assertEquals("Jordan Lee", second.name());
        assertEquals("JL", second.initials());
        assertTrue(second.onboarded());
    }

    @Test
    void anAdvisorSeesTheFixtureStudentUnderTheFixtureName() {
        // Act
        Student student = service.getStudent("morgan-thibodaux", BILL).orElseThrow();

        // Assert
        assertEquals("Morgan A. Thibodaux", student.name());
    }

    @Test
    void getStudentShowsTheRecommendedCoursesTheCatalogueReturns() {
        // Arrange
        RecommendedCourse real = new RecommendedCourse("FINE 4170", "Financial Modeling", 3, "why",
                "Vinh C Tran", "MW 3:30-4:45 pm", "A+", null, "66626", "02");
        when(recommended.fromCatalog(any())).thenReturn(List.of(real));

        // Act
        Student student = service.getStudent("morgan-thibodaux", MORGAN).orElseThrow();

        // Assert
        assertEquals(List.of(real), student.courses());
    }

    @Test
    void aSignedInStudentSeesTheirOwnTickedActions() {
        // Act
        Student student = service.getStudent("morgan-thibodaux", MORGAN).orElseThrow();

        // Assert
        assertEquals("mine", student.weeklyActions().get(0).key());
    }

    @Test
    void anAdvisorSeesTheFixtureActions() {
        // Act
        Student student = service.getStudent("morgan-thibodaux", BILL).orElseThrow();

        // Assert
        assertEquals("update-resume-headline", student.weeklyActions().get(0).key());
    }
}
