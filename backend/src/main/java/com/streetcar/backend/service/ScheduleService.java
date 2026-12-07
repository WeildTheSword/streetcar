package com.streetcar.backend.service;

import com.streetcar.backend.model.Rating;
import com.streetcar.backend.model.SavedCourse;
import com.streetcar.backend.model.ScheduleEntry;
import com.streetcar.backend.model.User;
import com.streetcar.backend.repository.SavedCourseRepository;
import com.streetcar.backend.repository.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.OffsetDateTime;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.NoSuchElementException;
import java.util.regex.Pattern;

/**
 * The courses and sections a student has hearted onto their schedule. A student
 * only ever reaches their own rows. An entry is held once, under its crn when it
 * has one (a section) and else under its course code.
 */
@Service
public class ScheduleService {
    public static final int MAX_ENTRIES = 60;
    /** Tulane codes are four letters and four digits; the law school's start with a digit (1LAW 1110). */
    private static final Pattern CODE = Pattern.compile("^\\d?[A-Z]{3,4} \\d{4}[A-Z]?$");

    private final SavedCourseRepository saved;
    private final UserRepository users;
    private final Clock clock;

    public ScheduleService(SavedCourseRepository saved, UserRepository users, Clock clock) {
        this.saved = saved;
        this.users = users;
        this.clock = clock;
    }

    /** The student's schedule, oldest first. */
    @Transactional(readOnly = true)
    public List<ScheduleEntry> forStudent(long userId) {
        return saved.findByUserIdOrderByIdAsc(userId).stream().map(SavedCourse::toEntry).toList();
    }

    /** Puts an entry on the schedule; one already there under the same key is left as it is. */
    @Transactional
    public ScheduleEntry add(long userId, ScheduleEntry request) {
        ScheduleEntry entry = validate(request);
        String key = keyOf(entry);
        var existing = saved.findByUserIdAndEntryKey(userId, key);
        if (existing.isPresent()) {
            return existing.get().toEntry();
        }
        if (saved.countByUserId(userId) >= MAX_ENTRIES) {
            throw new IllegalArgumentException("A schedule holds at most " + MAX_ENTRIES + " courses.");
        }
        User user = users.findById(userId).orElseThrow(() -> new NoSuchElementException("Account not found."));
        OffsetDateTime now = OffsetDateTime.now(clock).truncatedTo(ChronoUnit.MICROS);
        return saved.save(new SavedCourse(user, key, entry, now)).toEntry();
    }

    /** Takes an entry off the schedule. One that is not there is already gone, so that is not an error. */
    @Transactional
    public void remove(long userId, String entryKey) {
        saved.deleteByUserIdAndEntryKey(userId, entryKey == null ? "" : entryKey.strip());
    }

    private static String keyOf(ScheduleEntry entry) {
        return entry.crn() != null ? entry.crn() : entry.code();
    }

    private static ScheduleEntry validate(ScheduleEntry request) {
        if (request == null) {
            throw new IllegalArgumentException("A course is required.");
        }
        String code = optional(request.code(), "Code", 20);
        if (code == null || !CODE.matcher(code).matches()) {
            throw new IllegalArgumentException("That is not a course code.");
        }
        String title = optional(request.title(), "Title", 200);
        if (title == null) {
            throw new IllegalArgumentException("A title is required.");
        }
        Double credits = request.credits();
        if (credits != null && (credits < 0 || credits > 30)) {
            throw new IllegalArgumentException("Credits must be between 0 and 30.");
        }
        return new ScheduleEntry(code, title, credits == null ? null : Math.round(credits * 100) / 100.0,
                optional(request.instructor(), "Instructor", 300), optional(request.meeting(), "Meeting", 200),
                optional(request.section(), "Section", 10), optional(request.crn(), "CRN", 20),
                rating(request.rating()));
    }

    private static Rating rating(Rating rating) {
        if (rating == null) {
            return null;
        }
        if (rating.score() == null || rating.score() < 0 || rating.score() > 5 || rating.count() == null
                || rating.count() < 0) {
            throw new IllegalArgumentException("That rating is not valid.");
        }
        if ((rating.difficulty() != null && (rating.difficulty() < 0 || rating.difficulty() > 5))
                || (rating.wouldTakeAgain() != null && (rating.wouldTakeAgain() < 0 || rating.wouldTakeAgain() > 100))) {
            throw new IllegalArgumentException("That rating is not valid.");
        }
        String url = rating.url();
        if (url == null || !url.startsWith(Rating.PROFILE_URL) || url.length() > 300) {
            throw new IllegalArgumentException("That rating is not valid.");
        }
        Double difficulty = rating.difficulty() == null ? null : Math.round(rating.difficulty() * 10) / 10.0;
        return new Rating(Math.round(rating.score() * 10) / 10.0, rating.count(), difficulty,
                rating.wouldTakeAgain(), url);
    }

    /** Trimmed, null when blank, and refused over its length. */
    private static String optional(String value, String field, int max) {
        String trimmed = value == null ? "" : value.strip();
        if (trimmed.length() > max) {
            throw new IllegalArgumentException(field + " must be " + max + " characters or fewer.");
        }
        return trimmed.isEmpty() ? null : trimmed;
    }
}
