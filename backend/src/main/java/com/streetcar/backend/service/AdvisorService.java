package com.streetcar.backend.service;

import com.streetcar.backend.model.Advisor;
import com.streetcar.backend.model.AdvisorDashboard;
import com.streetcar.backend.model.Appointment;
import com.streetcar.backend.model.AuthenticatedUser;
import com.streetcar.backend.model.Identity;
import com.streetcar.backend.model.Student;
import com.streetcar.backend.repository.UserRepository;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Optional;

import static com.streetcar.backend.service.DemoFixtures.BILL_ID;

/**
 * The advisor console. The schedule, the alumni radar
 * and the header counts come from the database; the pre-brief
 * narrative and the updates feed are still the demo's fixtures. The pre-brief's
 * student, concerns included, is the demo's fixture student on purpose: it is a
 * scripted walkthrough, not any one real student. A real student's own concerns
 * reach an advisor on their record ({@link StudentDirectoryService}).
 */
@Service
public class AdvisorService {
    private final DemoFixtures fixtures;
    private final CurrentProfiles profiles;
    private final AppointmentService appointments;
    private final AlumniService alumni;
    private final UserRepository users;

    public AdvisorService(DemoFixtures fixtures, CurrentProfiles profiles, AppointmentService appointments,
                          AlumniService alumni, UserRepository users) {
        this.fixtures = fixtures;
        this.profiles = profiles;
        this.appointments = appointments;
        this.alumni = alumni;
        this.users = users;
    }

    public Optional<AdvisorDashboard> getDashboard(String advisorId, AuthenticatedUser who) {
        if (!BILL_ID.equals(advisorId)) {
            return Optional.empty();
        }
        List<Appointment> schedule = appointments.today(who.id());
        // The pre-brief introduces the first session of the day; with none booked there is no next session.
        Appointment next = schedule.isEmpty() ? null : schedule.get(0);
        Student nextStudent = profiles.morgan();
        int studentCount = users.findByRole(AccountRole.STUDENT.name(), Sort.unsorted()).size();
        return Optional.of(new AdvisorDashboard(
            billFor(who).withCounts(studentCount, schedule.size()),
            nextStudent,
            next,
            schedule,
            fixtures.updates(),
            alumni.radar()));
    }

    /** The demo advisor under the signed-in advisor's own name. */
    private Advisor billFor(AuthenticatedUser who) {
        return users.findById(who.id())
            .map(user -> profiles.billAs(new Identity(user.getDisplayName(), Names.initials(user.getDisplayName()))))
            .orElseGet(profiles::bill);
    }
}
