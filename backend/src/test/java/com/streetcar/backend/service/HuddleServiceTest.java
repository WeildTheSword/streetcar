package com.streetcar.backend.service;

import com.streetcar.backend.model.AdvisingAppointment;
import com.streetcar.backend.model.Huddle;
import com.streetcar.backend.model.HuddlePresence;
import com.streetcar.backend.model.User;
import com.streetcar.backend.model.UserCharacter;
import com.streetcar.backend.repository.AppointmentRepository;
import com.streetcar.backend.repository.HuddlePresenceRepository;
import com.streetcar.backend.repository.UserCharacterRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.test.util.ReflectionTestUtils;

import java.time.Clock;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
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
    private HuddleService service;

    private final User bill = user(1, "ADVISOR", "Bill Hudlow");
    private final User morgan = user(5, "STUDENT", "Morgan A. Thibodaux");

    @BeforeEach
    void setUp() {
        appointments = mock(AppointmentRepository.class);
        presence = mock(HuddlePresenceRepository.class);
        characters = mock(UserCharacterRepository.class);
        service = new HuddleService(appointments, presence, characters, CLOCK);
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
}
