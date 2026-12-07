package com.streetcar.backend.service;

import com.streetcar.backend.model.CharacterEntry;
import com.streetcar.backend.model.Classmate;
import com.streetcar.backend.model.ClassmateGroup;
import com.streetcar.backend.model.ClassmateRow;
import com.streetcar.backend.repository.SavedCourseRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * Who else has a section saved: for the sections on a student's screen, the other
 * students with each one on their schedule. Shows a first name and last initial and
 * a character, never an email, and never the student asking.
 */
@Service
public class ClassmateService {
    /** The most sections one request may ask about. */
    public static final int MAX_KEYS = 60;
    /** The most people returned for one section; the total still counts them all. */
    public static final int MAX_PEOPLE = 12;
    /** As saved_courses.entry_key: a longer key cannot match anything. */
    private static final int KEY_LENGTH = 40;

    private final SavedCourseRepository saved;

    public ClassmateService(SavedCourseRepository saved) {
        this.saved = saved;
    }

    /**
     * For each key (a crn, or a course code) that someone else has saved, how many have
     * and the first {@value #MAX_PEOPLE} of them, earliest saved first. A key nobody else
     * has is left out. One query, whatever the number of keys.
     */
    @Transactional(readOnly = true)
    public Map<String, ClassmateGroup> forKeys(long userId, List<String> keys) {
        Set<String> wanted = new LinkedHashSet<>();
        for (String key : keys == null ? List.<String>of() : keys) {
            String trimmed = key == null ? "" : key.strip();
            if (!trimmed.isEmpty() && trimmed.length() <= KEY_LENGTH) {
                wanted.add(trimmed);
            }
        }
        if (wanted.size() > MAX_KEYS) {
            throw new IllegalArgumentException("Ask about at most " + MAX_KEYS + " sections at a time.");
        }
        if (wanted.isEmpty()) {
            return Map.of();
        }
        Map<String, List<Classmate>> people = new LinkedHashMap<>();
        Map<String, Integer> totals = new LinkedHashMap<>();
        for (ClassmateRow row : saved.findClassmates(wanted, userId)) {
            int total = totals.merge(row.entryKey(), 1, Integer::sum);
            List<Classmate> shown = people.computeIfAbsent(row.entryKey(), key -> new ArrayList<>());
            if (total <= MAX_PEOPLE) {
                shown.add(classmate(row));
            }
        }
        Map<String, ClassmateGroup> groups = new LinkedHashMap<>();
        people.forEach((key, shown) -> groups.put(key, new ClassmateGroup(totals.get(key), List.copyOf(shown))));
        return groups;
    }

    private static Classmate classmate(ClassmateRow row) {
        String name = row.displayName() == null ? "" : row.displayName();
        CharacterEntry character = row.peepId() == null ? null
                : new CharacterEntry(row.peepId(), row.skin(), row.clothes());
        return new Classmate(Names.firstAndInitial(name), Names.initials(name), character);
    }
}
