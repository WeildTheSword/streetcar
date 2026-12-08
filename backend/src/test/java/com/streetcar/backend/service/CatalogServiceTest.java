package com.streetcar.backend.service;

import com.streetcar.backend.model.CatalogCourse;
import com.streetcar.backend.model.CatalogCourseView;
import com.streetcar.backend.model.CatalogSection;
import com.streetcar.backend.model.Rating;
import com.streetcar.backend.repository.CatalogRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.data.domain.Pageable;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class CatalogServiceTest {
    private CatalogRepository repository;
    private CatalogService service;

    @BeforeEach
    void setUp() {
        repository = mock(CatalogRepository.class);
        service = new CatalogService(repository);
    }

    @Test
    void searchJoinsEachCourseToItsSectionsAndNamesTheTerm() {
        // Arrange
        when(repository.search(eq("202630"), any(), any())).thenReturn(List.of(
                new CatalogCourse(1, "202630", "TEST 1000", "Fixture", 3.0, "3", "About it."),
                new CatalogCourse(2, "202630", "TEST 2000", "Empty", null, null, null)));
        when(repository.findSections(List.of(1L, 2L))).thenReturn(List.of(
                new CatalogSection(10, 1, "90001", "01", "Ada Lovelace", "MW 3:30-4:45 pm", "Hall 1",
                        new Rating(4.5, 10, 2.0, 90, Rating.PROFILE_URL + "77")),
                new CatalogSection(11, 1, "90002", "02", null, null, null,
                        new Rating(4.8, 2, 3.0, null, Rating.PROFILE_URL + "78"))));

        // Act
        List<CatalogCourseView> result = service.search("test", null);

        // Assert
        assertEquals(2, result.size());
        assertEquals("Fall 2026", result.get(0).term());
        assertEquals(List.of("90001", "90002"), result.get(0).sections().stream().map(s -> s.crn()).toList());
        assertEquals("Ada Lovelace", result.get(0).sections().get(0).instructor());
        assertTrue(result.get(1).sections().isEmpty());
        assertNull(result.get(1).rating());
        assertEquals(4.5, result.get(0).sections().get(0).rating().score());
        assertEquals(4.8, result.get(0).rating().score());
    }

    @Test
    void searchOfAnotherTermAsksForThatTermAndNamesIt() {
        // Arrange
        when(repository.search(eq("202710"), any(), any())).thenReturn(List.of(
                new CatalogCourse(5, "202710", "TEST 4000", "Spring Only", 3.0, "3", null)));
        when(repository.findSections(List.of(5L))).thenReturn(List.of());

        // Act
        List<CatalogCourseView> result = service.search("202710", "", null);

        // Assert
        verify(repository).search(eq("202710"), eq("%%"), any());
        assertEquals(1, result.size());
        assertEquals("Spring 2027", result.get(0).term());
    }

    @Test
    void searchOfATermWithNoRowsIsEmpty() {
        // Arrange
        when(repository.search(eq("209910"), any(), any())).thenReturn(List.of());

        // Act
        List<CatalogCourseView> result = service.search("209910", null, null);

        // Assert
        assertTrue(result.isEmpty());
    }

    @Test
    void termNameReadsTheSeasonFromTheCodeAndKeepsAnUnknownCode() {
        // Arrange
        List<String> codes = List.of("202630", "202710", "202620", "202799", "spring", "");

        // Act
        List<String> names = codes.stream().map(CatalogService::termName).toList();

        // Assert
        assertEquals(List.of("Fall 2026", "Spring 2027", "Summer 2026", "202799", "spring", ""), names);
    }

    @Test
    void searchLowerCasesTrimsAndEscapesTheQueryIntoALikePattern() {
        // Arrange
        when(repository.search(any(), any(), any())).thenReturn(List.of());

        // Act
        List<CatalogCourseView> result = service.search("  CMPS_15%  ", 10);

        // Assert
        ArgumentCaptor<String> pattern = ArgumentCaptor.forClass(String.class);
        ArgumentCaptor<Pageable> page = ArgumentCaptor.forClass(Pageable.class);
        verify(repository).search(eq("202630"), pattern.capture(), page.capture());
        assertEquals("%cmps\\_15\\%%", pattern.getValue());
        assertEquals(10, page.getValue().getPageSize());
        assertTrue(result.isEmpty());
        verify(repository, never()).findSections(any());
    }

    @Test
    void searchDefaultsAndClampsTheLimitAndTreatsNoQueryAsMatchAll() {
        // Arrange
        when(repository.search(any(), any(), any())).thenReturn(List.of());
        ArgumentCaptor<String> pattern = ArgumentCaptor.forClass(String.class);
        ArgumentCaptor<Pageable> page = ArgumentCaptor.forClass(Pageable.class);

        // Act
        service.search(null, null);
        service.search("", 5000);
        service.search("", 0);

        // Assert
        verify(repository, org.mockito.Mockito.times(3)).search(any(), pattern.capture(), page.capture());
        assertEquals("%%", pattern.getAllValues().get(0));
        assertEquals(List.of(50, 200, 1), page.getAllValues().stream().map(Pageable::getPageSize).toList());
    }
}
