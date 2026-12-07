package com.streetcar.backend.service;

import com.streetcar.backend.model.Concern;
import com.streetcar.backend.model.StudentConcern;
import com.streetcar.backend.repository.StudentConcernRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.List;

/**
 * What each student has on their mind before advising (SCRUM-201): read by the student's own dashboard and by
 * an advisor opening their record, and replaced as a whole when the student saves.
 */
@Service
public class ConcernService {
    public static final int MAX_CONCERNS = 6;
    public static final int MAX_TITLE = 60;
    public static final int MAX_DETAIL = 300;

    /** The advisor's card marks each concern with a colour, taken in turn from its place in the list. */
    static final List<String> TONES = List.of("rose", "amber", "violet", "sky");

    private final StudentConcernRepository concerns;

    public ConcernService(StudentConcernRepository concerns) {
        this.concerns = concerns;
    }

    /** The student's saved concerns in their order; empty when they have saved none. */
    @Transactional(readOnly = true)
    public List<Concern> forStudent(long userId) {
        return concerns.findByUserIdOrderByPositionAsc(userId).stream()
                .map(row -> concern(row.getPosition(), row.getTitle(), row.getDetail()))
                .toList();
    }

    /**
     * Replaces the student's concerns with these, trimmed, and returns them as saved.
     *
     * @throws IllegalArgumentException when the list is missing, too long, or a title or detail is empty or too long
     */
    @Transactional
    public List<Concern> replace(long userId, List<Concern> wanted) {
        List<Concern> clean = validated(wanted);
        concerns.deleteAllOfUser(userId);
        List<StudentConcern> rows = new ArrayList<>();
        for (int i = 0; i < clean.size(); i++) {
            rows.add(new StudentConcern(userId, i, clean.get(i).title(), clean.get(i).detail()));
        }
        concerns.saveAll(rows);
        return clean;
    }

    private static List<Concern> validated(List<Concern> wanted) {
        if (wanted == null) {
            throw new IllegalArgumentException("Send the list of concerns, even if it is empty.");
        }
        if (wanted.size() > MAX_CONCERNS) {
            throw new IllegalArgumentException("Keep it to " + MAX_CONCERNS + " concerns or fewer.");
        }
        List<Concern> clean = new ArrayList<>();
        for (Concern concern : wanted) {
            if (concern == null) {
                throw new IllegalArgumentException("Each concern needs a title and a detail.");
            }
            String title = text(concern.title(), "title", MAX_TITLE);
            String detail = text(concern.detail(), "detail", MAX_DETAIL);
            clean.add(concern(clean.size(), title, detail));
        }
        return List.copyOf(clean);
    }

    private static String text(String value, String field, int max) {
        String trimmed = value == null ? "" : value.strip();
        if (trimmed.isEmpty()) {
            throw new IllegalArgumentException("Each concern needs a " + field + ".");
        }
        if (trimmed.length() > max) {
            throw new IllegalArgumentException("A concern's " + field + " must be " + max + " characters or fewer.");
        }
        return trimmed;
    }

    static Concern concern(int position, String title, String detail) {
        return new Concern(title, detail, TONES.get(Math.floorMod(position, TONES.size())));
    }
}
