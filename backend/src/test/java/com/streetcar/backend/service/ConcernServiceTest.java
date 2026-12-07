package com.streetcar.backend.service;

import com.streetcar.backend.model.Concern;
import com.streetcar.backend.model.StudentConcern;
import com.streetcar.backend.repository.StudentConcernRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.mockito.InOrder;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/** A student's saved concerns, with the repository mocked. */
class ConcernServiceTest {
    private StudentConcernRepository repository;
    private ConcernService service;

    @BeforeEach
    void setUp() {
        repository = mock(StudentConcernRepository.class);
        service = new ConcernService(repository);
    }

    private static Concern concern(String title, String detail) {
        return new Concern(title, detail, null);
    }

    @Test
    void aStudentWithNoRowsHasNoConcerns() {
        // Arrange
        when(repository.findByUserIdOrderByPositionAsc(7L)).thenReturn(List.of());

        // Act
        List<Concern> concerns = service.forStudent(7);

        // Assert
        assertTrue(concerns.isEmpty());
    }

    @Test
    void savedConcernsComeBackInOrderEachWithAToneFromItsPlace() {
        // Arrange
        when(repository.findByUserIdOrderByPositionAsc(7L)).thenReturn(List.of(
                new StudentConcern(7, 0, "Rent", "Too high."),
                new StudentConcern(7, 1, "Screen", "I froze."),
                new StudentConcern(7, 4, "Fifth", "Wraps around.")));

        // Act
        List<Concern> concerns = service.forStudent(7);

        // Assert
        assertEquals(new Concern("Rent", "Too high.", "rose"), concerns.get(0));
        assertEquals(new Concern("Screen", "I froze.", "amber"), concerns.get(1));
        assertEquals("rose", concerns.get(2).tone());
    }

    @Test
    @SuppressWarnings("unchecked")
    void replacingDeletesTheOldListThenSavesTheNewOneTrimmedAndInOrder() {
        // Arrange
        List<Concern> wanted = List.of(concern("  Rent  ", " Too high. "), concern("Screen", "I froze."));

        // Act
        List<Concern> saved = service.replace(7, wanted);

        // Assert
        assertEquals(List.of(new Concern("Rent", "Too high.", "rose"), new Concern("Screen", "I froze.", "amber")),
                saved);
        InOrder order = inOrder(repository);
        order.verify(repository).deleteAllOfUser(7L);
        ArgumentCaptor<List<StudentConcern>> rows = ArgumentCaptor.forClass(List.class);
        order.verify(repository).saveAll(rows.capture());
        assertEquals(2, rows.getValue().size());
        assertEquals(0, rows.getValue().get(0).getPosition());
        assertEquals("Rent", rows.getValue().get(0).getTitle());
        assertEquals("Too high.", rows.getValue().get(0).getDetail());
        assertEquals(7L, rows.getValue().get(1).getUserId());
        assertEquals(1, rows.getValue().get(1).getPosition());
    }

    @Test
    void anEmptyListClearsEveryConcern() {
        // Act
        List<Concern> saved = service.replace(7, List.of());

        // Assert
        assertTrue(saved.isEmpty());
        verify(repository).deleteAllOfUser(7L);
    }

    @Test
    void sixIsTheMostAndSevenIsRefused() {
        // Arrange
        List<Concern> six = new ArrayList<>();
        for (int i = 0; i < 6; i++) {
            six.add(concern("T" + i, "D" + i));
        }
        List<Concern> seven = new ArrayList<>(six);
        seven.add(concern("T6", "D6"));

        // Act and Assert
        assertEquals(6, service.replace(7, six).size());
        IllegalArgumentException error = assertThrows(IllegalArgumentException.class, () -> service.replace(7, seven));
        assertEquals("Keep it to 6 concerns or fewer.", error.getMessage());
    }

    @Test
    void titlesAndDetailsMustBePresentAndWithinTheirLimits() {
        // Arrange
        String sixtyOne = "x".repeat(61);
        String threeHundredOne = "y".repeat(301);

        // Act and Assert
        assertEquals(60, service.replace(7, List.of(concern("x".repeat(60), "y".repeat(300)))).get(0).title().length());
        assertThrows(IllegalArgumentException.class, () -> service.replace(7, List.of(concern(sixtyOne, "d"))));
        assertThrows(IllegalArgumentException.class, () -> service.replace(7, List.of(concern("t", threeHundredOne))));
        assertThrows(IllegalArgumentException.class, () -> service.replace(7, List.of(concern("   ", "d"))));
        assertThrows(IllegalArgumentException.class, () -> service.replace(7, List.of(concern("t", null))));
        assertThrows(IllegalArgumentException.class, () -> service.replace(7, Arrays.asList((Concern) null)));
    }

    @Test
    void aMissingListIsRefusedAndNothingIsDeleted() {
        // Act
        IllegalArgumentException error = assertThrows(IllegalArgumentException.class, () -> service.replace(7, null));

        // Assert
        assertEquals("Send the list of concerns, even if it is empty.", error.getMessage());
        verify(repository, never()).deleteAllOfUser(anyLong());
        verify(repository, never()).saveAll(any());
    }
}
