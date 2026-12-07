package com.streetcar.backend.service;

import com.streetcar.backend.model.CatalogCourse;
import com.streetcar.backend.model.CatalogCourseView;
import com.streetcar.backend.model.CatalogCourseView.SectionView;
import com.streetcar.backend.model.CatalogSection;
import com.streetcar.backend.repository.CatalogRepository;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;

import com.streetcar.backend.model.Rating;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.Objects;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

/** Searches the full Fall 2026 schedule by course code or title. */
@Service
public class CatalogService {
    public static final String TERM = "202630";
    public static final String TERM_NAME = "Fall 2026";
    static final int DEFAULT_LIMIT = 50;
    static final int MAX_LIMIT = 200;

    private static final Set<String> TERM_WORDS = Set.of(TERM_NAME.toLowerCase(Locale.ROOT).split(" "));

    private final CatalogRepository catalog;

    public CatalogService(CatalogRepository catalog) {
        this.catalog = catalog;
    }

    /** Whether a printed term, 'Fall 2026' or the transcript's '2026 Fall', is the catalogue's term. */
    public static boolean isCurrentTerm(String printed) {
        return printed != null
                && Set.of(printed.strip().toLowerCase(Locale.ROOT).split("\\s+")).equals(TERM_WORDS);
    }

    /** Up to {@code limit} courses (50 when null, at most 200, at least 1) matching q, by code. */
    public List<CatalogCourseView> search(String q, Integer limit) {
        int size = limit == null ? DEFAULT_LIMIT : Math.max(1, Math.min(limit, MAX_LIMIT));
        String text = q == null ? "" : q.trim().toLowerCase(Locale.ROOT)
                .replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_");
        List<CatalogCourse> courses = catalog.search(TERM, "%" + text + "%", PageRequest.of(0, size));
        if (courses.isEmpty()) {
            return List.of();
        }
        Map<Long, List<SectionView>> sections = new LinkedHashMap<>();
        for (CatalogSection s : catalog.findSections(courses.stream().map(CatalogCourse::getId).toList())) {
            sections.computeIfAbsent(s.getCourseId(), id -> new ArrayList<>()).add(
                    new SectionView(s.getCrn(), s.getSection(), s.getInstructor(), s.getMeeting(), s.getLocation(), s.getRating()));
        }
        return courses.stream().map(c -> {
            List<SectionView> own = sections.getOrDefault(c.getId(), List.of());
            return new CatalogCourseView(c.getCode(), c.getTitle(), c.getCredits(), c.getCreditsText(),
                    c.getDescription(), TERM_NAME, best(own), own);
        }).toList();
    }

    /** The highest-scored rating among the sections, more ratings winning a tie; null when none has one. */
    private static Rating best(List<SectionView> sections) {
        return sections.stream().map(SectionView::rating).filter(Objects::nonNull)
                .max(Comparator.comparing(Rating::score).thenComparing(Rating::count)).orElse(null);
    }
}
