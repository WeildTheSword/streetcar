package com.streetcar.backend.service;

import com.streetcar.backend.model.CharacterEntry;
import com.streetcar.backend.model.Classmate;
import com.streetcar.backend.model.ClassmateGroup;
import com.streetcar.backend.model.ClassmateRow;
import com.streetcar.backend.repository.SavedCourseRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.stream.IntStream;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class ClassmateServiceTest {
    private SavedCourseRepository saved;
    private ClassmateService service;

    @BeforeEach
    void setUp() {
        saved = mock(SavedCourseRepository.class);
        service = new ClassmateService(saved);
    }

    @SuppressWarnings("unchecked")
    private Collection<String> keysAsked() {
        ArgumentCaptor<Collection<String>> keys = ArgumentCaptor.forClass(Collection.class);
        verify(saved, times(1)).findClassmates(keys.capture(), eq(5L));
        return keys.getValue();
    }

    @Test
    void groupsEachKeysClassmatesUnderItWithAShortNameInitialsAndCharacter() {
        // Arrange
        when(saved.findClassmates(any(), eq(5L))).thenReturn(List.of(
                new ClassmateRow("12345", "Sam Q. Robichaux", 45, "#e3b394", "#bfddf3"),
                new ClassmateRow("23456", "Ana Perez", null, null, null),
                new ClassmateRow("12345", "Jo Kim", 2, null, null)));

        // Act
        Map<String, ClassmateGroup> groups = service.forKeys(5, List.of("12345", "23456", "34567"));

        // Assert
        assertEquals(List.of("12345", "23456"), new ArrayList<>(groups.keySet()));
        assertEquals(new ClassmateGroup(2, List.of(
                new Classmate("Sam R.", "SR", new CharacterEntry(45, "#e3b394", "#bfddf3")),
                new Classmate("Jo K.", "JK", new CharacterEntry(2, null, null)))), groups.get("12345"));
        Classmate ana = groups.get("23456").people().get(0);
        assertEquals("Ana P.", ana.name());
        assertNull(ana.character());
    }

    @Test
    void asksTheRepositoryOnceForEveryKeyTrimmedWithoutBlanksOrRepeats() {
        // Arrange
        when(saved.findClassmates(any(), anyLong())).thenReturn(List.of());

        // Act
        Map<String, ClassmateGroup> groups = service.forKeys(5, Arrays.asList(" 12345 ", "", null, "FINE 4170", "12345"));

        // Assert
        assertTrue(groups.isEmpty());
        assertEquals(List.of("12345", "FINE 4170"), new ArrayList<>(keysAsked()));
    }

    @Test
    void returnsTheFirstTwelvePeopleButCountsThemAll() {
        // Arrange
        List<ClassmateRow> rows = IntStream.rangeClosed(1, 15)
                .mapToObj(i -> new ClassmateRow("12345", "Student" + i + " Last", null, null, null))
                .toList();
        when(saved.findClassmates(any(), eq(5L))).thenReturn(rows);

        // Act
        ClassmateGroup group = service.forKeys(5, List.of("12345")).get("12345");

        // Assert
        assertEquals(15, group.total());
        assertEquals(ClassmateService.MAX_PEOPLE, group.people().size());
        assertEquals("Student1 L.", group.people().get(0).name());
        assertEquals("Student12 L.", group.people().get(11).name());
    }

    @Test
    void noKeysOrOnlyBlankOnesAnswerEmptyWithoutAQuery() {
        // Act
        Map<String, ClassmateGroup> none = service.forKeys(5, null);
        Map<String, ClassmateGroup> blank = service.forKeys(5, List.of(" ", ""));

        // Assert
        assertTrue(none.isEmpty());
        assertTrue(blank.isEmpty());
        verify(saved, never()).findClassmates(any(), anyLong());
    }

    @Test
    void moreThanSixtyKeysAreRefused() {
        // Arrange
        List<String> keys = IntStream.rangeClosed(1, ClassmateService.MAX_KEYS + 1).mapToObj(i -> "1" + i).toList();

        // Act
        IllegalArgumentException error = assertThrows(IllegalArgumentException.class, () -> service.forKeys(5, keys));

        // Assert
        assertEquals("Ask about at most 60 sections at a time.", error.getMessage());
        verify(saved, never()).findClassmates(any(), anyLong());
    }

    @Test
    void aKeyLongerThanAnyEntryKeyIsLeftOut() {
        // Arrange
        when(saved.findClassmates(any(), anyLong())).thenReturn(List.of());

        // Act
        service.forKeys(5, List.of("x".repeat(41), "12345"));

        // Assert
        assertEquals(List.of("12345"), new ArrayList<>(keysAsked()));
    }

    @Test
    void aBlankOrMissingDisplayNameStillGivesAName() {
        // Arrange
        when(saved.findClassmates(any(), eq(5L))).thenReturn(List.of(
                new ClassmateRow("12345", "  ", null, null, null),
                new ClassmateRow("12345", null, null, null, null)));

        // Act
        List<Classmate> people = service.forKeys(5, List.of("12345")).get("12345").people();

        // Assert
        assertEquals(new Classmate("A classmate", "?", null), people.get(0));
        assertEquals(new Classmate("A classmate", "?", null), people.get(1));
    }
}
