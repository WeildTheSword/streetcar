package com.streetcar.backend.service;

import com.streetcar.backend.model.CatalogCourseView;
import com.streetcar.backend.model.CatalogCourseView.SectionView;
import com.streetcar.backend.model.RecommendedCourse;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Optional;

/**
 * Fills the curated recommendations (code, why, fit) with the real Fall 2026 course:
 * title, credits, instructor, meeting, rating and the CRN of the section shown.
 */
@Service
public class RecommendedCourseService {

    private final CatalogService catalog;

    public RecommendedCourseService(CatalogService catalog) {
        this.catalog = catalog;
    }

    /**
     * The curated courses as the catalogue lists them, skipping any code it does not hold.
     * When it holds none (a fresh database before the import), the curated values are returned
     * unchanged, so the demo never shows an empty card.
     */
    public List<RecommendedCourse> fromCatalog(List<RecommendedCourse> curated) {
        List<RecommendedCourse> found = curated.stream()
                .map(c -> lookup(c).map(view -> merge(c, view)))
                .flatMap(Optional::stream)
                .toList();
        return found.isEmpty() ? curated : found;
    }

    private Optional<CatalogCourseView> lookup(RecommendedCourse curated) {
        return catalog.search(curated.code(), 5).stream()
                .filter(v -> v.code().equalsIgnoreCase(curated.code()))
                .findFirst();
    }

    private static RecommendedCourse merge(RecommendedCourse curated, CatalogCourseView view) {
        SectionView section = view.sections().stream().filter(s -> s.rating() != null).findFirst()
                .or(() -> view.sections().stream().findFirst()).orElse(null);
        int credits = view.credits() == null ? curated.credits() : (int) Math.round(view.credits());
        return new RecommendedCourse(view.code(), view.title(), credits, curated.why(),
                section == null ? null : section.instructor(),
                section == null ? null : section.meeting(),
                curated.fit(),
                section == null ? null : section.rating(),
                section == null ? null : section.crn(),
                section == null ? null : section.section());
    }
}
