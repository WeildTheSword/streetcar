package com.streetcar.backend.service;

import com.streetcar.backend.model.AdvisingAppointment;
import com.streetcar.backend.model.CharacterEntry;
import com.streetcar.backend.model.Huddle;
import com.streetcar.backend.model.HuddlePresence;
import com.streetcar.backend.model.User;
import com.streetcar.backend.repository.AppointmentRepository;
import com.streetcar.backend.repository.HuddlePresenceRepository;
import com.streetcar.backend.repository.UserCharacterRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.Duration;
import java.time.OffsetDateTime;
import java.time.temporal.ChronoUnit;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * The huddle of an appointment under way (SCRUM-163): who it is between and
 * which of the two have joined. Only the appointment's advisor and student
 * ever see it or join it, because every call starts from the caller's own
 * appointments.
 */
@Service
public class HuddleService {
    /**
     * How long a session lasts. The appointments table keeps a start time and
     * no end or duration, so every session is taken to run this long.
     */
    static final Duration SESSION_LENGTH = Duration.ofMinutes(30);

    private final AppointmentRepository appointments;
    private final HuddlePresenceRepository presence;
    private final UserCharacterRepository characters;
    private final Clock clock;

    public HuddleService(AppointmentRepository appointments, HuddlePresenceRepository presence,
                         UserCharacterRepository characters, Clock clock) {
        this.appointments = appointments;
        this.presence = presence;
        this.characters = characters;
        this.clock = clock;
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

    /** Started no later than now and less than a session ago; the latest start if two overlap. */
    private Optional<AdvisingAppointment> underWay(long userId) {
        OffsetDateTime now = OffsetDateTime.now(clock);
        return appointments.findStartedBetween(userId, now.minus(SESSION_LENGTH), now).stream().findFirst();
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
