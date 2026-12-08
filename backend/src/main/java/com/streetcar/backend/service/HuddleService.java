package com.streetcar.backend.service;

import com.streetcar.backend.model.AdvisingAppointment;
import com.streetcar.backend.model.CharacterEntry;
import com.streetcar.backend.model.Huddle;
import com.streetcar.backend.model.HuddlePresence;
import com.streetcar.backend.model.HuddleRequest;
import com.streetcar.backend.model.User;
import com.streetcar.backend.repository.AppointmentRepository;
import com.streetcar.backend.repository.HuddlePresenceRepository;
import com.streetcar.backend.repository.UserCharacterRepository;
import com.streetcar.backend.repository.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.Duration;
import java.time.OffsetDateTime;
import java.time.temporal.ChronoUnit;
import java.util.NoSuchElementException;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * The huddle of an appointment under way (SCRUM-163): who it is between and
 * which of the two have joined. Only the appointment's two people ever see it
 * or join it, because every call starts from the caller's own appointments.
 * An advisor can also start one on the spot with a student or an alum
 * (SCRUM-215); the alum then sits on the appointment's student side.
 */
@Service
public class HuddleService {
    /**
     * How long a session lasts. The appointments table keeps a start time and
     * no end or duration, so every session is taken to run this long.
     */
    static final Duration SESSION_LENGTH = Duration.ofMinutes(30);
    /** The tag on a huddle an advisor starts on the spot rather than books. */
    static final String HUDDLE_TAG = "Huddle";
    private static final String PICK_SOMEONE = "Pick a student or an alum to huddle with.";

    private final AppointmentRepository appointments;
    private final HuddlePresenceRepository presence;
    private final UserCharacterRepository characters;
    private final UserRepository users;
    private final Clock clock;

    public HuddleService(AppointmentRepository appointments, HuddlePresenceRepository presence,
                         UserCharacterRepository characters, UserRepository users, Clock clock) {
        this.appointments = appointments;
        this.presence = presence;
        this.characters = characters;
        this.users = users;
        this.clock = clock;
    }

    /**
     * Starts a huddle now between the advisor and a student or an alum (SCRUM-215): an appointment starting
     * this moment, tagged "Huddle", with the advisor already in it. The other person sees it as any huddle
     * and joins only if they choose to. When the two are booked to meet within one session length, that
     * session is moved to start now instead, keeping its own tags, so there is never a second one (SCRUM-225).
     */
    @Transactional
    public Huddle start(long advisorId, HuddleRequest request) {
        if (request == null || request.userId() == null) {
            throw new IllegalArgumentException(PICK_SOMEONE);
        }
        User other = users.findById(request.userId())
                .orElseThrow(() -> new NoSuchElementException("User " + request.userId() + " not found"));
        if (other.getId() == advisorId || AccountRole.ADVISOR.name().equals(other.getRole())) {
            throw new IllegalArgumentException(PICK_SOMEONE);
        }
        if (underWay(advisorId).isPresent()) {
            throw new IllegalStateException("Finish the session under way first.");
        }
        User advisor = users.findById(advisorId)
                .orElseThrow(() -> new NoSuchElementException("User " + advisorId + " not found"));
        OffsetDateTime now = OffsetDateTime.now(clock).truncatedTo(ChronoUnit.MICROS);
        AdvisingAppointment huddle = appointments.save(bookedSoon(advisorId, other.getId(), now)
                .map(booked -> booked.startingAt(now))
                .orElseGet(() -> new AdvisingAppointment(advisor, other, now, HUDDLE_TAG)));
        presence.save(new HuddlePresence(new HuddlePresence.Key(huddle.getId(), advisorId), now));
        return view(huddle, advisorId);
    }

    /** The huddle under way that the user is part of, if there is one. */
    @Transactional(readOnly = true)
    public Optional<Huddle> current(long userId) {
        return underWay(userId).map(appointment -> view(appointment, userId));
    }

    /** Puts the user in their huddle; joining twice keeps the first time. Empty when none is under way. */
    @Transactional
    public Optional<Huddle> join(long userId) {
        return underWay(userId).map(appointment -> {
            HuddlePresence.Key key = new HuddlePresence.Key(appointment.getId(), userId);
            if (!presence.existsById(key)) {
                presence.save(new HuddlePresence(key, OffsetDateTime.now(clock).truncatedTo(ChronoUnit.MICROS)));
            }
            return view(appointment, userId);
        });
    }

    /** Takes the user out of their huddle; leaving when not in it changes nothing. Empty when none is under way. */
    @Transactional
    public Optional<Huddle> leave(long userId) {
        return underWay(userId).map(appointment -> {
            HuddlePresence.Key key = new HuddlePresence.Key(appointment.getId(), userId);
            if (presence.existsById(key)) {
                presence.deleteById(key);
            }
            return view(appointment, userId);
        });
    }

    /**
     * The advisor's unfinished session with this person booked to start within one session length from now, the
     * earliest if two are. A huddle started early takes it over (its start moves to now) rather than booking a
     * second one that would take over at the booked time. One already started is not looked for here: any
     * unfinished session that started less than a session ago is under way, and start refuses while one is.
     */
    private Optional<AdvisingAppointment> bookedSoon(long advisorId, long otherId, OffsetDateTime now) {
        return appointments.findByAdvisorIdAndStartsAtGreaterThanEqualAndStartsAtLessThanOrderByStartsAtAsc(
                        advisorId, now, now.plus(SESSION_LENGTH)).stream()
                .filter(appointment -> appointment.getEndedAt() == null && appointment.getStudent().getId() == otherId)
                .findFirst();
    }

    /**
     * Started no later than now and less than a session ago, and not yet finished by the advisor; the latest
     * start if two overlap.
     */
    private Optional<AdvisingAppointment> underWay(long userId) {
        OffsetDateTime now = OffsetDateTime.now(clock);
        return appointments.findStartedBetween(userId, now.minus(SESSION_LENGTH), now).stream()
                .filter(appointment -> appointment.getEndedAt() == null)
                .findFirst();
    }

    private Huddle view(AdvisingAppointment appointment, long userId) {
        Set<Long> joined = presence.findByIdAppointmentId(appointment.getId()).stream()
                .map(row -> row.getId().getUserId())
                .collect(Collectors.toSet());
        User advisor = appointment.getAdvisor();
        User student = appointment.getStudent();
        boolean advisorAsking = advisor.getId() == userId;
        Huddle.Person you = person(advisorAsking ? advisor : student, joined);
        Huddle.Person with = person(advisorAsking ? student : advisor, joined);
        return new Huddle(appointment.getId(), appointment.getStartsAt(),
                appointment.getStartsAt().plus(SESSION_LENGTH), you, with);
    }

    private Huddle.Person person(User user, Set<Long> joined) {
        CharacterEntry character = characters.findById(user.getId())
                .map(saved -> new CharacterEntry(saved.getPeepId(), saved.getSkin(), saved.getClothes()))
                .orElse(null);
        return new Huddle.Person(user.getId(), user.getDisplayName(), Names.initials(user.getDisplayName()),
                user.getRole(), character, joined.contains(user.getId()));
    }
}
