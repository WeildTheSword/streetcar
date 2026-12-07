package com.streetcar.backend.service;

import com.streetcar.backend.model.Rating;
import com.streetcar.backend.model.SavedCourse;
import com.streetcar.backend.model.ScheduleEntry;
import com.streetcar.backend.model.User;
import com.streetcar.backend.repository.SavedCourseRepository;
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
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class ScheduleServiceTest {
    private static final Clock CLOCK = Clock.fixed(Instant.parse("2026-12-06T15:00:00Z"), ZoneId.of("America/Chicago"));
    private static final OffsetDateTime NOW = OffsetDateTime.now(CLOCK);
    private static final String URL = Rating.PROFILE_URL + "2212280";

    private SavedCourseRepository saved;
    private UserRepository users;
    private ScheduleService service;
    private User morgan;

    @BeforeEach
    void setUp() {
        saved = mock(SavedCourseRepository.class);
        users = mock(UserRepository.class);
        service = new ScheduleService(saved, users, CLOCK);
        morgan = new User("morgan@tulane.edu", "not-a-real-hash", "STUDENT", "Morgan A. Thibodaux");
        ReflectionTestUtils.setField(morgan, "id", 5L);
    }

    private static ScheduleEntry section(String code, String crn) {
        return new ScheduleEntry(code, code + " title", 3.0, "Dr. Roux", "MW 3:30-4:45 pm", "01", crn,
                new Rating(4.5, 12, 3.0, 80, URL));
    }

    @Test
    void forStudentReturnsTheEntriesInTheOrderTheRepositoryGives() {
        // Arrange
        ScheduleEntry first = section("FINE 4170", "12345");
        ScheduleEntry second = section("ECON 3000", "23456");
        when(saved.findByUserIdOrderByIdAsc(5L)).thenReturn(List.of(
                new SavedCourse(morgan, "12345", first, NOW), new SavedCourse(morgan, "23456", second, NOW)));

        // Act
        List<ScheduleEntry> entries = service.forStudent(5);

        // Assert
        assertEquals(List.of(first, second), entries);
    }

    @Test
    void addStoresASectionUnderItsCrnAndTrimsTheFields() {
        // Arrange
        when(saved.findByUserIdAndEntryKey(5L, "12345")).thenReturn(Optional.empty());
        when(saved.countByUserId(5L)).thenReturn(0L);
        when(users.findById(5L)).thenReturn(Optional.of(morgan));
        when(saved.save(any(SavedCourse.class))).thenAnswer(call -> call.getArgument(0));
        ArgumentCaptor<SavedCourse> stored = ArgumentCaptor.forClass(SavedCourse.class);

        // Act
        ScheduleEntry entry = service.add(5, new ScheduleEntry(" FINE 4170 ", " Corporate Finance ", 3.0, " ", null,
                "01", "12345", null));

        // Assert
        verify(saved).save(stored.capture());
        assertEquals("12345", stored.getValue().getEntryKey());
        assertEquals(morgan, stored.getValue().getUser());
        assertEquals(NOW, stored.getValue().getCreatedAt());
        assertEquals(new ScheduleEntry("FINE 4170", "Corporate Finance", 3.0, null, null, "01", "12345", null), entry);
    }

    @Test
    void addStoresACourseWithNoCrnUnderItsCodeAndKeepsItsRating() {
        // Arrange
        when(saved.findByUserIdAndEntryKey(5L, "1LAW 1110")).thenReturn(Optional.empty());
        when(users.findById(5L)).thenReturn(Optional.of(morgan));
        when(saved.save(any(SavedCourse.class))).thenAnswer(call -> call.getArgument(0));
        ScheduleEntry request = new ScheduleEntry("1LAW 1110", "Contracts I", null, null, null, null, null,
                new Rating(4.54, 3, 4.0, null, URL));

        // Act
        ScheduleEntry entry = service.add(5, request);

        // Assert
        assertEquals(new Rating(4.5, 3, 4.0, null, URL), entry.rating());
        assertNull(entry.crn());
        assertNull(entry.credits());
        ArgumentCaptor<SavedCourse> stored = ArgumentCaptor.forClass(SavedCourse.class);
        verify(saved).save(stored.capture());
        assertEquals("1LAW 1110", stored.getValue().getEntryKey());
    }

    @Test
    void addingAnEntryThatIsAlreadySavedChangesNothing() {
        // Arrange
        ScheduleEntry there = section("FINE 4170", "12345");
        when(saved.findByUserIdAndEntryKey(5L, "12345")).thenReturn(Optional.of(new SavedCourse(morgan, "12345", there, NOW)));

        // Act
        ScheduleEntry entry = service.add(5, section("FINE 4170", "12345"));

        // Assert
        assertEquals(there, entry);
        verify(saved, never()).save(any());
    }

    @Test
    void addRefusesASixtyFirstEntry() {
        // Arrange
        when(saved.findByUserIdAndEntryKey(5L, "12345")).thenReturn(Optional.empty());
        when(saved.countByUserId(5L)).thenReturn(60L);

        // Act and Assert
        assertThrows(IllegalArgumentException.class, () -> service.add(5, section("FINE 4170", "12345")));
        verify(saved, never()).save(any());
    }

    @Test
    void addRefusesAnInvalidEntry() {
        // Arrange
        List<ScheduleEntry> invalid = List.of(
                new ScheduleEntry(null, "T", null, null, null, null, null, null),
                new ScheduleEntry("fine 4170", "T", null, null, null, null, null, null),
                new ScheduleEntry("FINE4170", "T", null, null, null, null, null, null),
                new ScheduleEntry("FINE 417", "T", null, null, null, null, null, null),
                new ScheduleEntry("FINE 4170", " ", null, null, null, null, null, null),
                new ScheduleEntry("FINE 4170", "x".repeat(201), null, null, null, null, null, null),
                new ScheduleEntry("FINE 4170", "T", -1.0, null, null, null, null, null),
                new ScheduleEntry("FINE 4170", "T", 31.0, null, null, null, null, null),
                new ScheduleEntry("FINE 4170", "T", null, "x".repeat(301), null, null, null, null),
                new ScheduleEntry("FINE 4170", "T", null, null, "x".repeat(201), null, null, null),
                new ScheduleEntry("FINE 4170", "T", null, null, null, "x".repeat(11), null, null),
                new ScheduleEntry("FINE 4170", "T", null, null, null, null, "x".repeat(21), null),
                new ScheduleEntry("FINE 4170", "T", null, null, null, null, null, new Rating(null, 1, null, null, URL)),
                new ScheduleEntry("FINE 4170", "T", null, null, null, null, null, new Rating(5.1, 1, null, null, URL)),
                new ScheduleEntry("FINE 4170", "T", null, null, null, null, null, new Rating(4.0, null, null, null, URL)),
                new ScheduleEntry("FINE 4170", "T", null, null, null, null, null, new Rating(4.0, -1, null, null, URL)),
                new ScheduleEntry("FINE 4170", "T", null, null, null, null, null, new Rating(4.0, 1, 5.5, null, URL)),
                new ScheduleEntry("FINE 4170", "T", null, null, null, null, null, new Rating(4.0, 1, null, 101, URL)),
                new ScheduleEntry("FINE 4170", "T", null, null, null, null, null, new Rating(4.0, 1, null, null, null)),
                new ScheduleEntry("FINE 4170", "T", null, null, null, null, null,
                        new Rating(4.0, 1, null, null, "https://example.com/professor/1")));

        // Act and Assert
        for (ScheduleEntry bad : invalid) {
            assertThrows(IllegalArgumentException.class, () -> service.add(5, bad), bad.toString());
        }
        assertThrows(IllegalArgumentException.class, () -> service.add(5, null));
        verify(saved, never()).save(any());
    }

    @Test
    void addForAMissingAccountIsNotFound() {
        // Arrange
        when(saved.findByUserIdAndEntryKey(5L, "12345")).thenReturn(Optional.empty());
        when(users.findById(5L)).thenReturn(Optional.empty());

        // Act and Assert
        assertThrows(NoSuchElementException.class, () -> service.add(5, section("FINE 4170", "12345")));
    }

    @Test
    void removeDeletesTheStudentsEntryByItsTrimmedKey() {
        // Act
        service.remove(5, " 12345 ");
        service.remove(5, null);

        // Assert
        verify(saved).deleteByUserIdAndEntryKey(5L, "12345");
        verify(saved).deleteByUserIdAndEntryKey(5L, "");
    }
}
