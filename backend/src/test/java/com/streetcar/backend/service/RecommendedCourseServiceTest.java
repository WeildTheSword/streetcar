package com.streetcar.backend.service;

import com.streetcar.backend.model.CatalogCourseView;
import com.streetcar.backend.model.CatalogCourseView.SectionView;
import com.streetcar.backend.model.Rating;
import com.streetcar.backend.model.RecommendedCourse;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class RecommendedCourseServiceTest {
    private static final Rating RATING = new Rating(5.0, 22, 2.6, 100, "https://www.ratemyprofessors.com/professor/2836125");
    private static final RecommendedCourse CURATED = new RecommendedCourse("FINE 4170", "Old title", 1,
            "Because modeling.", "Old Prof", "old time", "A+", null, null, null);

    private CatalogService catalog;
    private RecommendedCourseService service;

    @BeforeEach
    void setUp() {
        catalog = mock(CatalogService.class);
        service = new RecommendedCourseService(catalog);
    }

    private static CatalogCourseView view(String code, Double credits, SectionView... sections) {
        return new CatalogCourseView(code, "Financial Modeling", credits, "3", null, "Fall 2026", null, List.of(sections));
    }

    @Test
    void takesEveryFieldButWhyAndFitFromTheFirstRatedSection() {
        // Arrange
        when(catalog.search(eq("FINE 4170"), anyInt())).thenReturn(List.of(view("FINE 4170", 3.0,
                new SectionView("82712", "01", "C. Edward Fee", "MW 3:30-4:45 pm", "Hall", null),
                new SectionView("66626", "02", "Vinh C Tran", "MW 5:00 pm", "Hall", RATING))));

        // Act
        List<RecommendedCourse> result = service.fromCatalog(List.of(CURATED));

        // Assert
        assertEquals(List.of(new RecommendedCourse("FINE 4170", "Financial Modeling", 3, "Because modeling.",
                "Vinh C Tran", "MW 5:00 pm", "A+", RATING, "66626", "02")), result);
    }

    @Test
    void usesTheFirstSectionWhenNoneIsRated() {
        // Arrange
        when(catalog.search(eq("FINE 4170"), anyInt())).thenReturn(List.of(view("FINE 4170", null,
                new SectionView("1", "01", "A", "TR", null, null),
                new SectionView("2", "02", "B", "MW", null, null))));

        // Act
        RecommendedCourse result = service.fromCatalog(List.of(CURATED)).get(0);

        // Assert
        assertEquals("1", result.crn());
        assertEquals("A", result.instructor());
        assertNull(result.rating());
        assertEquals(1, result.credits());
    }

    @Test
    void keepsTheCourseWithNoSectionsAndSkipsCodesTheCatalogueLacks() {
        // Arrange
        RecommendedCourse missing = new RecommendedCourse("XXXX 0000", "Gone", 3, "w", null, null, "B", null, null, null);
        when(catalog.search(eq("FINE 4170"), anyInt())).thenReturn(List.of(
                view("FINE 4170 LAB", 3.0), view("FINE 4170", 3.0)));
        when(catalog.search(eq("XXXX 0000"), anyInt())).thenReturn(List.of());

        // Act
        List<RecommendedCourse> result = service.fromCatalog(List.of(CURATED, missing));

        // Assert
        assertEquals(1, result.size());
        assertEquals("FINE 4170", result.get(0).code());
        assertNull(result.get(0).crn());
        assertNull(result.get(0).instructor());
    }

    @Test
    void fallsBackToTheCuratedValuesWhenTheCatalogueHoldsNone() {
        // Arrange
        when(catalog.search(eq("FINE 4170"), anyInt())).thenReturn(List.of());

        // Act
        List<RecommendedCourse> result = service.fromCatalog(List.of(CURATED));

        // Assert
        assertEquals(List.of(CURATED), result);
    }
}
