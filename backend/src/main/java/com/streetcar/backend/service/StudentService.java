package com.streetcar.backend.service;

import com.streetcar.backend.model.AuthenticatedUser;
import com.streetcar.backend.model.Identity;
import com.streetcar.backend.model.Student;
import com.streetcar.backend.model.User;
import com.streetcar.backend.repository.UserRepository;
import org.springframework.stereotype.Service;

import java.time.OffsetDateTime;
import java.util.Optional;

import static com.streetcar.backend.service.DemoFixtures.MORGAN;
import static com.streetcar.backend.service.DemoFixtures.MORGAN_ID;

@Service
public class StudentService {

    private final CurrentProfiles profiles;
    private final UserRepository users;
    private final AlumniService alumni;
    private final RecommendedCourseService recommended;
    private final WeeklyActionService weekly;
    private final ConcernService concerns;

    public StudentService(CurrentProfiles profiles, UserRepository users, AlumniService alumni,
                          RecommendedCourseService recommended, WeeklyActionService weekly,
                          ConcernService concerns) {
        this.profiles = profiles;
        this.users = users;
        this.alumni = alumni;
        this.recommended = recommended;
        this.weekly = weekly;
        this.concerns = concerns;
    }

    /**
     * The demo student, with recommended courses read from the catalogue. A signed-in student sees
     * the record under their own name and their own onboarding state, with their own alumni
     * conversations and their own saved concerns (empty until they save some) from the database.
     * An advisor sees the fixture student, concerns included: that record is the demo's, not a
     * real student's, and a real student's concerns reach an advisor through their record in
     * {@link StudentDirectoryService}.
     */
    public Optional<Student> getStudent(String id, AuthenticatedUser who) {
        if (!MORGAN_ID.equals(id)) {
            return Optional.empty();
        }
        if (who == null || who.isAdvisor()) {
            return Optional.of(withCatalogCourses(profiles.morgan()));
        }
        Student own = users.findById(who.id())
            .map(user -> profiles.morganAs(
                new Identity(user.getDisplayName(), Names.initials(user.getDisplayName())),
                AccountRole.STUDENT.isOnboarded(user)))
            .orElseGet(() -> profiles.morganAs(MORGAN, false));
        return Optional.of(withCatalogCourses(own)
            .withConversations(alumni.conversationsFor(who.id()))
            .withWeeklyActions(weekly.forStudent(who.id()))
            .withConcerns(concerns.forStudent(who.id())));
    }

    private Student withCatalogCourses(Student student) {
        return student.withCourses(recommended.fromCatalog(student.courses()));
    }

    /** Records that the signed-in student finished the fingerprint, for them alone, and returns their record. */
    public Optional<Student> completeFingerprint(String id, AuthenticatedUser who) {
        if (getStudent(id, who).isEmpty()) {
            return Optional.empty();
        }
        if (who != null && !who.isAdvisor()) {
            users.markOnboarded(who.id(), OffsetDateTime.now());
        }
        return getStudent(id, who);
    }
}
