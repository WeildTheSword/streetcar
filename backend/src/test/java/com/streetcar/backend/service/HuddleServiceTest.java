package com.streetcar.backend.service;

import com.streetcar.backend.model.AdvisingAppointment;
import com.streetcar.backend.model.Huddle;
import com.streetcar.backend.model.HuddlePresence;
import com.streetcar.backend.model.HuddleRequest;
import com.streetcar.backend.model.User;
import com.streetcar.backend.model.UserCharacter;
import com.streetcar.backend.repository.AppointmentRepository;
import com.streetcar.backend.repository.HuddlePresenceRepository;
import com.streetcar.backend.repository.UserCharacterRepository;
import com.streetcar.backend.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.test.util.ReflectionTestUtils;

import java.time.Clock;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.util.List;
import java.util.NoSuchElementException;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class HuddleServiceTest {
    /** 10:10 in New Orleans. */
    private static final Instant NOW = Instant.parse("2026-11-17T16:10:00Z");
    private static final Clock CLOCK = Clock.fixed(NOW, ZoneId.of("America/Chicago"));
    private static final OffsetDateTime NOW_HERE = OffsetDateTime.now(CLOCK);
    private static final OffsetDateTime AT_10 = OffsetDateTime.parse("2026-11-17T10:00-06:00");

    private AppointmentRepository appointments;
    private HuddlePresenceRepository presence;
    private UserCharacterRepository characters;
    private UserRepository users;
    private HuddleService service;

    private final User bill = user(1, "ADVISOR", "Bill Hudlow");
    private final User morgan = user(5, "STUDENT", "Morgan A. Thibodaux");
    private final User sarah = user(20, "ALUMNI", "Sarah Kim");
    private final User kim = user(2, "ADVISOR", "Kim Lee");

    @BeforeEach
    void setUp() {
        appointments = mock(AppointmentRepository.class);
        presence = mock(HuddlePresenceRepository.class);
        characters = mock(UserCharacterRepository.class);
        users = mock(UserRepository.class);
        service = new HuddleService(appointments, presence, characters, users, CLOCK);
    }

    private static User user(long id, String role, String name) {
        User user = new User(name.toLowerCase().replace(' ', '.') + "@tulane.edu", "not-a-real-hash", role, name);
        ReflectionTestUtils.setField(user, "id", id);
        return user;
    }

    private void underWayFor(long userId, AdvisingAppointment... found) {
        when(appointments.findStartedBetween(userId, NOW_HERE.minusMinutes(30), NOW_HERE)).thenReturn(List.of(found));
    }

    private AdvisingAppointment sessionAt10() {
        AdvisingAppointment appointment = new AdvisingAppointment(bill, morgan, AT_10, "Check-in");
        ReflectionTestUtils.setField(appointment, "id", 40L);
        return appointment;
    }

    private static HuddlePresence in(long appointmentId, long userId) {
        return new HuddlePresence(new HuddlePresence.Key(appointmentId, userId), OffsetDateTime.parse("2026-11-17T10:02-06:00"));
    }

    @Test
    void theStudentSeesTheAdvisorTheyAreMeetingAndWhoHasJoined() {
        // Arrange
        underWayFor(5, sessionAt10());
        when(presence.findByIdAppointmentId(40L)).thenReturn(List.of(in(40, 1)));
        when(characters.findById(1L)).thenReturn(Optional.of(new UserCharacter(bill, 13, "#e3b394", null, NOW_HERE)));
        when(characters.findById(5L)).thenReturn(Optional.empty());

        // Act
        Huddle huddle = service.current(5).orElseThrow();

        // Assert
        assertEquals(40, huddle.appointmentId());
        assertEquals(AT_10, huddle.startsAt());
        assertEquals(AT_10.plusMinutes(30), huddle.endsAt());
        assertEquals("Morgan A. Thibodaux", huddle.you().name());
        assertEquals("MT", huddle.you().initials());
        assertEquals("STUDENT", huddle.you().role());
        assertFalse(huddle.you().joined());
        assertNull(huddle.you().character());
        assertEquals("Bill Hudlow", huddle.with().name());
        assertEquals("ADVISOR", huddle.with().role());
        assertTrue(huddle.with().joined());
        assertEquals(13, huddle.with().character().peepId());
        assertEquals("#e3b394", huddle.with().character().skin());
    }

    @Test
    void theAdvisorSeesTheStudentAsTheOtherPerson() {
        // Arrange
        underWayFor(1, sessionAt10());
        when(presence.findByIdAppointmentId(40L)).thenReturn(List.of());
        when(characters.findById(any())).thenReturn(Optional.empty());

        // Act
        Huddle huddle = service.current(1).orElseThrow();

        // Assert
        assertEquals("Bill Hudlow", huddle.you().name());
        assertEquals("Morgan A. Thibodaux", huddle.with().name());
        assertFalse(huddle.with().joined());
    }

    @Test
    void thereIsNoHuddleWhenNoAppointmentIsUnderWay() {
        // Arrange
        underWayFor(5);

        // Act
        Optional<Huddle> huddle = service.current(5);

        // Assert
        assertTrue(huddle.isEmpty());
    }

    @Test
    void joiningRecordsThePersonAtTheClocksTime() {
        // Arrange
        underWayFor(5, sessionAt10());
        HuddlePresence.Key key = new HuddlePresence.Key(40, 5);
        when(presence.existsById(key)).thenReturn(false);
        when(presence.findByIdAppointmentId(40L)).thenReturn(List.of(in(40, 5)));
        when(characters.findById(any())).thenReturn(Optional.empty());

        // Act
        Huddle huddle = service.join(5).orElseThrow();

        // Assert
        ArgumentCaptor<HuddlePresence> saved = ArgumentCaptor.forClass(HuddlePresence.class);
        verify(presence).save(saved.capture());
        assertEquals(key, saved.getValue().getId());
        assertEquals(NOW_HERE, saved.getValue().getJoinedAt());
        assertTrue(huddle.you().joined());
    }

    @Test
    void joiningTwiceKeepsTheFirstRow() {
        // Arrange
        underWayFor(5, sessionAt10());
        when(presence.existsById(new HuddlePresence.Key(40, 5))).thenReturn(true);
        when(presence.findByIdAppointmentId(40L)).thenReturn(List.of(in(40, 5)));
        when(characters.findById(any())).thenReturn(Optional.empty());

        // Act
        service.join(5);

        // Assert
        verify(presence, never()).save(any());
    }

    @Test
    void joiningWithNothingUnderWayRecordsNothing() {
        // Arrange
        underWayFor(5);

        // Act
        Optional<Huddle> huddle = service.join(5);

        // Assert
        assertTrue(huddle.isEmpty());
        verify(presence, never()).save(any());
    }

    @Test
    void leavingDeletesThePersonsRow() {
        // Arrange
        underWayFor(1, sessionAt10());
        HuddlePresence.Key key = new HuddlePresence.Key(40, 1);
        when(presence.existsById(key)).thenReturn(true);
        when(presence.findByIdAppointmentId(40L)).thenReturn(List.of());
        when(characters.findById(any())).thenReturn(Optional.empty());

        // Act
        Huddle huddle = service.leave(1).orElseThrow();

        // Assert
        verify(presence).deleteById(key);
        assertFalse(huddle.you().joined());
    }

    @Test
    void leavingWhenNotInTheHuddleDeletesNothing() {
        // Arrange
        underWayFor(1, sessionAt10());
        when(presence.existsById(new HuddlePresence.Key(40, 1))).thenReturn(false);
        when(presence.findByIdAppointmentId(40L)).thenReturn(List.of());
        when(characters.findById(any())).thenReturn(Optional.empty());

        // Act
        service.leave(1);

        // Assert
        verify(presence, never()).deleteById(any());
    }

    @Test
    void leavingWithNothingUnderWayIsEmpty() {
        // Arrange
        underWayFor(1);

        // Act
        Optional<Huddle> huddle = service.leave(1);

        // Assert
        assertTrue(huddle.isEmpty());
        verify(presence, never()).deleteById(any());
    }

    @Test
    void presenceKeysAreEqualByAppointmentAndPerson() {
        // Arrange
        HuddlePresence.Key a = new HuddlePresence.Key(40, 5);
        HuddlePresence.Key b = new HuddlePresence.Key(40, 5);
        HuddlePresence.Key c = new HuddlePresence.Key(40, 1);

        // Act and Assert
        assertEquals(a, b);
        assertEquals(a.hashCode(), b.hashCode());
        assertFalse(a.equals(c));
        assertEquals(40L, a.getAppointmentId());
        assertEquals(5L, a.getUserId());
    }

    private AdvisingAppointment endedSessionAt10() {
        AdvisingAppointment appointment = sessionAt10().finished(AT_10.plusMinutes(5), "Went well", null);
        ReflectionTestUtils.setField(appointment, "id", 40L);
        return appointment;
    }

    /** Saves give a new appointment the id 41, and the advisor is the only one in the huddle once it starts. */
    private void startingWorks(User target) {
        when(users.findById(1L)).thenReturn(Optional.of(bill));
        when(users.findById(target.getId())).thenReturn(Optional.of(target));
        underWayFor(1);
        when(appointments.save(any(AdvisingAppointment.class))).thenAnswer(call -> {
            AdvisingAppointment saved = call.getArgument(0);
            if (saved.getId() == null) {
                ReflectionTestUtils.setField(saved, "id", 41L);
            }
            return saved;
        });
        when(presence.findByIdAppointmentId(41L)).thenReturn(List.of(in(41, 1)));
        when(characters.findById(any())).thenReturn(Optional.empty());
    }

    @Test
    void anAdvisorStartsAHuddleWithAStudentNowAndIsInItAtOnce() {
        // Arrange
        startingWorks(morgan);

        // Act
        Huddle huddle = service.start(1, new HuddleRequest(5L));

        // Assert
        ArgumentCaptor<AdvisingAppointment> saved = ArgumentCaptor.forClass(AdvisingAppointment.class);
        verify(appointments).save(saved.capture());
        assertEquals(1L, saved.getValue().getAdvisor().getId());
        assertEquals(5L, saved.getValue().getStudent().getId());
        assertEquals(NOW_HERE, saved.getValue().getStartsAt());
        assertEquals(List.of("Huddle"), saved.getValue().getTagList());
        ArgumentCaptor<HuddlePresence> joined = ArgumentCaptor.forClass(HuddlePresence.class);
        verify(presence).save(joined.capture());
        assertEquals(new HuddlePresence.Key(41, 1), joined.getValue().getId());
        assertEquals(41, huddle.appointmentId());
        assertEquals("Bill Hudlow", huddle.you().name());
        assertTrue(huddle.you().joined());
        assertEquals("Morgan A. Thibodaux", huddle.with().name());
        assertFalse(huddle.with().joined());
    }

    @Test
    void anAdvisorStartsAHuddleWithAnAlum() {
        // Arrange
        startingWorks(sarah);

        // Act
        Huddle huddle = service.start(1, new HuddleRequest(20L));

        // Assert
        assertEquals("Sarah Kim", huddle.with().name());
        assertEquals("ALUMNI", huddle.with().role());
    }

    @Test
    void aHuddleStartsAtTheClocksTimeToTheMicrosecond() {
        // Arrange
        Clock fine = Clock.fixed(Instant.parse("2026-11-17T16:10:00.123456789Z"), ZoneId.of("America/Chicago"));
        service = new HuddleService(appointments, presence, characters, users, fine);
        startingWorks(morgan);
        when(appointments.findStartedBetween(any(), any(), any())).thenReturn(List.of());

        // Act
        service.start(1, new HuddleRequest(5L));

        // Assert
        ArgumentCaptor<AdvisingAppointment> saved = ArgumentCaptor.forClass(AdvisingAppointment.class);
        verify(appointments).save(saved.capture());
        assertEquals(Instant.parse("2026-11-17T16:10:00.123456Z"), saved.getValue().getStartsAt().toInstant());
    }

    @Test
    void startingAHuddleWithSomeoneWhoDoesNotExistIsNotFound() {
        // Arrange
        when(users.findById(99L)).thenReturn(Optional.empty());
        underWayFor(1);

        // Act and Assert
        assertThrows(NoSuchElementException.class, () -> service.start(1, new HuddleRequest(99L)));
        verify(appointments, never()).save(any());
    }

    @Test
    void anAdvisorCannotHuddleWithThemselvesAnotherAdvisorOrNobody() {
        // Arrange
        when(users.findById(1L)).thenReturn(Optional.of(bill));
        when(users.findById(2L)).thenReturn(Optional.of(kim));
        underWayFor(1);

        // Act and Assert
        assertThrows(IllegalArgumentException.class, () -> service.start(1, new HuddleRequest(1L)));
        assertThrows(IllegalArgumentException.class, () -> service.start(1, new HuddleRequest(2L)));
        assertThrows(IllegalArgumentException.class, () -> service.start(1, new HuddleRequest(null)));
        assertThrows(IllegalArgumentException.class, () -> service.start(1, null));
        verify(appointments, never()).save(any());
    }

    @Test
    void anAdvisorAlreadyInASessionMustFinishItFirst() {
        // Arrange
        when(users.findById(5L)).thenReturn(Optional.of(morgan));
        underWayFor(1, sessionAt10());

        // Act
        IllegalStateException refused = assertThrows(IllegalStateException.class,
                () -> service.start(1, new HuddleRequest(5L)));

        // Assert
        assertEquals("Finish the session under way first.", refused.getMessage());
        verify(appointments, never()).save(any());
    }

    @Test
    void aFinishedSessionIsNoLongerUnderWayForEitherPerson() {
        // Arrange
        underWayFor(5, endedSessionAt10());
        underWayFor(1, endedSessionAt10());

        // Act
        Optional<Huddle> student = service.current(5);
        Optional<Huddle> advisor = service.current(1);

        // Assert
        assertTrue(student.isEmpty());
        assertTrue(advisor.isEmpty());
    }

    @Test
    void anAdvisorWhoseLastSessionFinishedCanStartAnother() {
        // Arrange
        startingWorks(morgan);
        underWayFor(1, endedSessionAt10());

        // Act
        Huddle huddle = service.start(1, new HuddleRequest(5L));

        // Assert
        assertEquals(41, huddle.appointmentId());
    }

    /** Sessions the advisor has booked from now until one session length from now. */
    private void bookedSoonFor(long advisorId, AdvisingAppointment... found) {
        when(appointments.findByAdvisorIdAndStartsAtGreaterThanEqualAndStartsAtLessThanOrderByStartsAtAsc(
                advisorId, NOW_HERE, NOW_HERE.plusMinutes(30))).thenReturn(List.of(found));
    }

    private AdvisingAppointment booked(User with, OffsetDateTime at, long id) {
        AdvisingAppointment appointment = new AdvisingAppointment(bill, with, at, "Check-in, Interview Thursday");
        ReflectionTestUtils.setField(appointment, "id", id);
        return appointment;
    }

    @Test
    void startingEarlyForASessionBookedWithThatPersonMovesItsStartToNowInsteadOfBookingAnother() {
        // Arrange: Morgan is booked at 10:15 and the advisor starts the huddle at 10:10
        startingWorks(morgan);
        bookedSoonFor(1, booked(morgan, NOW_HERE.plusMinutes(5), 43L));
        when(presence.findByIdAppointmentId(43L)).thenReturn(List.of(in(43, 1)));

        // Act
        Huddle huddle = service.start(1, new HuddleRequest(5L));

        // Assert
        ArgumentCaptor<AdvisingAppointment> saved = ArgumentCaptor.forClass(AdvisingAppointment.class);
        verify(appointments).save(saved.capture());
        assertEquals(43L, saved.getValue().getId());
        assertEquals(NOW_HERE, saved.getValue().getStartsAt());
        assertEquals(List.of("Check-in", "Interview Thursday"), saved.getValue().getTagList());
        assertNull(saved.getValue().getEndedAt());
        ArgumentCaptor<HuddlePresence> joined = ArgumentCaptor.forClass(HuddlePresence.class);
        verify(presence).save(joined.capture());
        assertEquals(new HuddlePresence.Key(43, 1), joined.getValue().getId());
        assertEquals(43, huddle.appointmentId());
        assertEquals(NOW_HERE, huddle.startsAt());
        assertTrue(huddle.you().joined());
    }

    @Test
    void theMovedSessionIsTheOneUnderWayAtItsBookedTime() {
        // Arrange: moved from 10:15 to 10:10, and the clock now reads 10:16
        startingWorks(morgan);
        bookedSoonFor(1, booked(morgan, NOW_HERE.plusMinutes(5), 43L));
        service.start(1, new HuddleRequest(5L));
        ArgumentCaptor<AdvisingAppointment> saved = ArgumentCaptor.forClass(AdvisingAppointment.class);
        verify(appointments).save(saved.capture());
        AdvisingAppointment moved = saved.getValue();
        Clock later = Clock.offset(CLOCK, java.time.Duration.ofMinutes(6));
        OffsetDateTime laterHere = OffsetDateTime.now(later);
        HuddleService afterwards = new HuddleService(appointments, presence, characters, users, later);
        when(appointments.findStartedBetween(1L, laterHere.minusMinutes(30), laterHere))
                .thenAnswer(call -> List.of(moved).stream()
                        .filter(a -> !a.getStartsAt().isAfter(laterHere) && a.getStartsAt().isAfter(laterHere.minusMinutes(30)))
                        .toList());
        when(presence.findByIdAppointmentId(43L)).thenReturn(List.of(in(43, 1)));

        // Act
        Huddle current = afterwards.current(1).orElseThrow();

        // Assert
        assertEquals(43, current.appointmentId());
    }

    @Test
    void aSessionBookedWithSomeoneElseIsNotTakenOver() {
        // Arrange: Sarah is booked at 10:15, and the advisor starts a huddle with Morgan
        startingWorks(morgan);
        bookedSoonFor(1, booked(sarah, NOW_HERE.plusMinutes(5), 43L));

        // Act
        Huddle huddle = service.start(1, new HuddleRequest(5L));

        // Assert
        ArgumentCaptor<AdvisingAppointment> saved = ArgumentCaptor.forClass(AdvisingAppointment.class);
        verify(appointments).save(saved.capture());
        assertEquals(41, huddle.appointmentId());
        assertEquals(List.of("Huddle"), saved.getValue().getTagList());
    }

    @Test
    void aSessionBookedMoreThanOneSessionLengthAwayIsNotTakenOver() {
        // Arrange: Morgan is booked at 10:45, past the 30 minute window the service asks for
        startingWorks(morgan);
        bookedSoonFor(1);
        when(appointments.findByAdvisorIdAndStartsAtGreaterThanEqualAndStartsAtLessThanOrderByStartsAtAsc(
                1L, NOW_HERE, NOW_HERE.plusMinutes(36))).thenReturn(List.of(booked(morgan, NOW_HERE.plusMinutes(35), 43L)));

        // Act
        Huddle huddle = service.start(1, new HuddleRequest(5L));

        // Assert
        ArgumentCaptor<AdvisingAppointment> saved = ArgumentCaptor.forClass(AdvisingAppointment.class);
        verify(appointments).save(saved.capture());
        assertEquals(41, huddle.appointmentId());
        assertEquals(NOW_HERE, saved.getValue().getStartsAt());
        assertEquals(List.of("Huddle"), saved.getValue().getTagList());
    }

    @Test
    void anAlumSeesTheHuddleTheyArePartOf() {
        // Arrange
        AdvisingAppointment huddle = new AdvisingAppointment(bill, sarah, NOW_HERE.minusMinutes(2), "Huddle");
        ReflectionTestUtils.setField(huddle, "id", 42L);
        underWayFor(20, huddle);
        when(presence.findByIdAppointmentId(42L)).thenReturn(List.of(in(42, 1)));
        when(characters.findById(any())).thenReturn(Optional.empty());

        // Act
        Huddle seen = service.current(20).orElseThrow();

        // Assert
        assertEquals("Sarah Kim", seen.you().name());
        assertEquals("Bill Hudlow", seen.with().name());
        assertTrue(seen.with().joined());
    }
}
