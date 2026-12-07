package com.streetcar.backend.service;

import com.streetcar.backend.model.AdvisorDashboard;
import com.streetcar.backend.model.AlumniConversation;
import com.streetcar.backend.model.AlumniRadarRow;
import com.streetcar.backend.model.Appointment;
import com.streetcar.backend.model.AuthenticatedUser;
import com.streetcar.backend.model.User;
import com.streetcar.backend.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.data.domain.Sort;
import org.springframework.test.util.ReflectionTestUtils;

import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class AdvisorServiceTest {
    private static final AuthenticatedUser BILL = new AuthenticatedUser(3, "ADVISOR");
    private static final Appointment JASMINE_AT_ONE = appointment("11", "5", "Jasmine L. Okoye", "1:00 PM");
    private static final Appointment MORGAN_AT_ELEVEN = appointment("10", "1", "Morgan A. Thibodaux", "11:30 AM");

    private AppointmentService appointments;
    private AlumniService alumni;
    private UserRepository users;
    private AdvisorService service;

    @BeforeEach
    void setUp() {
        appointments = mock(AppointmentService.class);
        alumni = mock(AlumniService.class);
        users = mock(UserRepository.class);
        service = new AdvisorService(new DemoFixtures(), new CurrentProfiles(new DemoFixtures()),
                appointments, alumni, users);
        User morgan = new User("morgan@tulane.edu", "hash", "STUDENT", "Morgan A. Thibodaux");
        ReflectionTestUtils.setField(morgan, "id", 1L);
        when(users.findByRole(eq("STUDENT"), any(Sort.class))).thenReturn(List.of(morgan, morgan, morgan, morgan));
    }

    private static Appointment appointment(String id, String studentId, String name, String time) {
        return new Appointment(id, studentId, name, "XX", time, "Finance", "Junior", 3.5, "Banking", List.of());
    }

    @Test
    void getDashboardReadsScheduleRadarAndCountsFromTheDatabase() {
        // Arrange
        AlumniRadarRow anna = new AlumniRadarRow("AC", "Anna Chen '22", "Freeman · Finance", "VP", "New York, NY", 2,
                "2 students", null);
        when(appointments.today(3)).thenReturn(List.of(MORGAN_AT_ELEVEN, JASMINE_AT_ONE));
        when(alumni.radar()).thenReturn(List.of(anna));

        // Act
        Optional<AdvisorDashboard> dashboard = service.getDashboard("bill-hudlow", BILL);

        // Assert
        assertTrue(dashboard.isPresent());
        assertEquals("bill-hudlow", dashboard.get().advisor().id());
        assertEquals(4, dashboard.get().advisor().studentCount());
        assertEquals(2, dashboard.get().advisor().appointmentCount());
        assertEquals("morgan-thibodaux", dashboard.get().nextStudent().id());
        assertEquals(List.of(MORGAN_AT_ELEVEN, JASMINE_AT_ONE), dashboard.get().schedule());
        assertEquals(List.of(anna), dashboard.get().alumniRadar());
        assertFalse(dashboard.get().updates().isEmpty());
    }

    @Test
    void theNextAppointmentIsTheFirstOfTheDay() {
        // Arrange
        when(appointments.today(3)).thenReturn(List.of(MORGAN_AT_ELEVEN, JASMINE_AT_ONE));

        // Act
        AdvisorDashboard dashboard = service.getDashboard("bill-hudlow", BILL).orElseThrow();

        // Assert
        assertEquals(MORGAN_AT_ELEVEN, dashboard.nextAppointment());
    }

    @Test
    void thereIsNoNextAppointmentOnAnEmptyDay() {
        // Arrange
        when(appointments.today(3)).thenReturn(List.of());

        // Act
        AdvisorDashboard dashboard = service.getDashboard("bill-hudlow", BILL).orElseThrow();

        // Assert
        assertNull(dashboard.nextAppointment());
        assertTrue(dashboard.schedule().isEmpty());
    }

    @Test
    void getDashboardReturnsEmptyForUnknownAdvisor() {
        // Arrange
        String advisorId = "nobody";

        // Act
        Optional<AdvisorDashboard> dashboard = service.getDashboard(advisorId, BILL);

        // Assert
        assertTrue(dashboard.isEmpty());
    }

    @Test
    void getDashboardShowsTheFixtureStudentUnderTheFixtureName() {
        // Arrange
        when(appointments.today(3)).thenReturn(List.of());

        // Act
        AdvisorDashboard dashboard = service.getDashboard("bill-hudlow", BILL).orElseThrow();

        // Assert
        assertEquals("Morgan A. Thibodaux", dashboard.nextStudent().name());
        assertTrue(dashboard.nextStudent().onboarded());
    }

    @Test
    void getDashboardShowsTheSignedInAdvisorsOwnName() {
        // Arrange
        when(appointments.today(3)).thenReturn(List.of());
        when(users.findById(3L)).thenReturn(Optional.of(new User("dana@tulane.edu", null, "ADVISOR", "Dana Fox")));

        // Act
        AdvisorDashboard dashboard = service.getDashboard("bill-hudlow", BILL).orElseThrow();

        // Assert
        assertEquals("Dana Fox", dashboard.advisor().name());
        assertEquals("DF", dashboard.advisor().initials());
    }
}
