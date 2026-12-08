package com.streetcar.backend.service;

import com.streetcar.backend.model.AccountInfo.AccountAppointment;
import com.streetcar.backend.model.AdvisingAppointment;
import com.streetcar.backend.model.Appointment;
import com.streetcar.backend.model.AppointmentEntry;
import com.streetcar.backend.model.AppointmentRequest;
import com.streetcar.backend.model.CharacterEntry;
import com.streetcar.backend.model.FinishRequest;
import com.streetcar.backend.model.Submission;
import com.streetcar.backend.model.User;
import com.streetcar.backend.repository.AppointmentRepository;
import com.streetcar.backend.repository.StudentProfileRepository;
import com.streetcar.backend.repository.SubmissionRepository;
import com.streetcar.backend.repository.UserCharacterRepository;
import com.streetcar.backend.repository.UserRepository;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Locale;
import java.util.NoSuchElementException;
import java.util.Optional;

/**
 * The appointments table: an advisor's schedule and board, a student's
 * upcoming sessions, and booking and cancelling. Reads run in a transaction
 * because both users on an appointment load lazily.
 */
@Service
public class AppointmentService {
    private static final Sort NEWEST_FIRST = Sort.by(Sort.Direction.DESC, "id");
    private static final DateTimeFormatter TIME = DateTimeFormatter.ofPattern("h:mm a", Locale.US);
    /** The longest wrap-up notes the appointments.notes column holds. */
    static final int NOTES_LIMIT = 4000;

    private final AppointmentRepository appointments;
    private final UserRepository users;
    private final SubmissionRepository submissions;
    private final StudentProfileRepository studentProfiles;
    private final UserCharacterRepository characters;
    private final Clock clock;

    public AppointmentService(AppointmentRepository appointments, UserRepository users,
                              SubmissionRepository submissions, StudentProfileRepository studentProfiles,
                              UserCharacterRepository characters, Clock clock) {
        this.appointments = appointments;
        this.users = users;
        this.submissions = submissions;
        this.studentProfiles = studentProfiles;
        this.characters = characters;
        this.clock = clock;
    }

    /**
     * The advisor's appointments today with students, earliest first, as the dashboard's schedule shows them.
     * A huddle with an alum is left out: it is on the board and in the live huddle banner only.
     */
    @Transactional(readOnly = true)
    public List<Appointment> today(long advisorId) {
        LocalDate today = LocalDate.now(clock);
        OffsetDateTime from = today.atStartOfDay(clock.getZone()).toOffsetDateTime();
        OffsetDateTime to = today.plusDays(1).atStartOfDay(clock.getZone()).toOffsetDateTime();
        return appointments
                .findByAdvisorIdAndStartsAtGreaterThanEqualAndStartsAtLessThanOrderByStartsAtAsc(advisorId, from, to)
                .stream()
                .filter(AppointmentService::withStudent)
                .map(this::toScheduleRow)
                .toList();
    }

    /**
     * Every appointment the advisor has, earliest first, for the appointments board. A huddle with an alum is
     * on it too, under the alum's name in the student fields, since this is the advisor's own record.
     */
    @Transactional(readOnly = true)
    public List<AppointmentEntry> board(long advisorId) {
        return appointments.findByAdvisorIdOrderByStartsAtAsc(advisorId).stream().map(AppointmentService::entry).toList();
    }

    /** A student's appointments, for the advisor looking that student up. */
    @Transactional(readOnly = true)
    public List<AppointmentEntry> forStudent(long studentId) {
        return appointments.findByStudentIdOrderByStartsAtAsc(studentId).stream().map(AppointmentService::entry).toList();
    }

    /**
     * Appointments on someone's account page, each named by the other side, with that person's account id and
     * drawing, so the student's meeting pill can show the advisor and open a chat with them.
     */
    @Transactional(readOnly = true)
    public List<AccountAppointment> forAccount(User user) {
        boolean advisor = AccountRole.ADVISOR.name().equals(user.getRole());
        List<AdvisingAppointment> rows = advisor
                ? appointments.findByAdvisorIdOrderByStartsAtAsc(user.getId())
                : appointments.findByStudentIdOrderByStartsAtAsc(user.getId());
        return rows.stream()
                .map(a -> {
                    User other = advisor ? a.getStudent() : a.getAdvisor();
                    return new AccountAppointment(a.getId(), other.getId(), other.getDisplayName(),
                            drawingOf(other.getId()), a.getStartsAt(), a.getTagList());
                })
                .toList();
    }

    private CharacterEntry drawingOf(long userId) {
        return characters.findById(userId)
                .map(saved -> new CharacterEntry(saved.getPeepId(), saved.getSkin(), saved.getClothes()))
                .orElse(null);
    }

    /** Books a session with a student account. A missing time or a non-student is refused. */
    @Transactional
    public AppointmentEntry book(long advisorId, AppointmentRequest request) {
        if (request == null || request.studentId() == null || request.startsAt() == null) {
            throw new IllegalArgumentException("A student and a start time are required.");
        }
        User student = users.findById(request.studentId())
                .filter(user -> AccountRole.STUDENT.name().equals(user.getRole()))
                .orElseThrow(() -> new IllegalArgumentException("That student does not exist."));
        AdvisingAppointment saved = appointments.save(
                new AdvisingAppointment(users.getReferenceById(advisorId), student, request.startsAt(), request.tags()));
        return entry(saved);
    }

    /** Cancels one of this advisor's appointments; anyone else's looks missing. */
    @Transactional
    public void cancel(long advisorId, long appointmentId) {
        AdvisingAppointment appointment = appointments.findById(appointmentId)
                .filter(a -> a.getAdvisor().getId() == advisorId)
                .orElseThrow(() -> new NoSuchElementException("Appointment " + appointmentId + " not found"));
        appointments.delete(appointment);
    }

    /**
     * Finishes one of this advisor's sessions now (SCRUM-215): saves the private notes, replaces the tags when
     * given, and books the next session with the same person when a time is given, tagged with the next tags
     * when there are any. Ending it ends its huddle
     * for both people. Anyone else's session looks missing.
     */
    @Transactional
    public AppointmentEntry.Finished finish(long advisorId, long appointmentId, FinishRequest request) {
        AdvisingAppointment appointment = appointments.findById(appointmentId)
                .filter(a -> a.getAdvisor().getId() == advisorId)
                .orElseThrow(() -> new NoSuchElementException("Appointment " + appointmentId + " not found"));
        if (appointment.getEndedAt() != null) {
            throw new IllegalStateException("That session is already finished.");
        }
        FinishRequest wrapUp = request == null ? new FinishRequest(null, null, null, null) : request;
        String notes = wrapUp.notes() == null || wrapUp.notes().isBlank() ? null : wrapUp.notes().strip();
        if (notes != null && notes.length() > NOTES_LIMIT) {
            throw new IllegalArgumentException("Notes are too long.");
        }
        OffsetDateTime now = OffsetDateTime.now(clock);
        OffsetDateTime nextStartsAt = nextTime(wrapUp.nextStartsAt(), now);
        AdvisingAppointment finished = appointments.save(
                appointment.finished(now.truncatedTo(ChronoUnit.MICROS), notes, wrapUp.tags()));
        AppointmentEntry next = nextStartsAt == null ? null : entry(appointments.save(
                new AdvisingAppointment(finished.getAdvisor(), finished.getStudent(), nextStartsAt, wrapUp.nextTags())));
        return new AppointmentEntry.Finished(entry(finished), next);
    }

    /** The next session's start: null when none was asked for; refused when it is not a time or not after now. */
    private static OffsetDateTime nextTime(String text, OffsetDateTime now) {
        if (text == null || text.isBlank()) {
            return null;
        }
        try {
            OffsetDateTime at = OffsetDateTime.parse(text.strip());
            if (at.isAfter(now)) {
                return at;
            }
        } catch (DateTimeParseException notATime) {
            // Answered below with the same message as a time in the past.
        }
        throw new IllegalArgumentException("Pick a time in the future.");
    }

    /** Held with a student account, not an alum: the only sessions the advisor's reports and schedule count. */
    public static boolean withStudent(AdvisingAppointment appointment) {
        return AccountRole.STUDENT.name().equals(appointment.getStudent().getRole());
    }

    private static AppointmentEntry entry(AdvisingAppointment a) {
        User student = a.getStudent();
        return new AppointmentEntry(a.getId(), student.getId(), student.getDisplayName(),
                Names.initials(student.getDisplayName()), a.getStartsAt(), a.getTagList(), a.getNotes(), a.getEndedAt());
    }

    /** The student's major, GPA and goal come from their newest submission; the year from their profile. */
    private Appointment toScheduleRow(AdvisingAppointment a) {
        User student = a.getStudent();
        Optional<Submission> latest = submissions.findByUserId(student.getId(), NEWEST_FIRST).stream().findFirst();
        String year = studentProfiles.findById(student.getId()).map(p -> p.getClassYear()).orElse("Year not set");
        return new Appointment(
                String.valueOf(a.getId()),
                String.valueOf(student.getId()),
                student.getDisplayName(),
                Names.initials(student.getDisplayName()),
                a.getStartsAt().atZoneSameInstant(clock.getZone()).format(TIME),
                latest.map(Submission::getMajor).orElse("Undeclared"),
                year,
                latest.map(s -> s.getGpa().doubleValue()).orElse(0.0),
                latest.map(Submission::getCareerGoal).orElse("Exploring"),
                a.getTagList());
    }
}
