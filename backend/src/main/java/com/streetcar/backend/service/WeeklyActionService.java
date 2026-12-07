package com.streetcar.backend.service;

import com.streetcar.backend.model.ActionItem;
import com.streetcar.backend.model.StudentAction;
import com.streetcar.backend.model.StudentActionDone;
import com.streetcar.backend.repository.StudentActionDoneRepository;
import com.streetcar.backend.repository.StudentActionRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.OffsetDateTime;
import java.time.format.DateTimeFormatter;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.NoSuchElementException;

/**
 * A student's "this week" list: the fixture's actions with the student's own ticks applied, then
 * the actions they added themselves, oldest first. Everything here is scoped to one user id.
 */
@Service
public class WeeklyActionService {
    static final int TITLE_MAX = 120;
    static final int DETAIL_MAX = 300;
    static final int DUE_MAX = 60;
    private static final String CUSTOM_PREFIX = "c-";
    private static final DateTimeFormatter DAY = DateTimeFormatter.ofPattern("MMM d", Locale.US);

    private final CurrentProfiles profiles;
    private final StudentActionDoneRepository ticks;
    private final StudentActionRepository custom;
    private final Clock clock;

    public WeeklyActionService(CurrentProfiles profiles, StudentActionDoneRepository ticks,
                               StudentActionRepository custom, Clock clock) {
        this.profiles = profiles;
        this.ticks = ticks;
        this.custom = custom;
        this.clock = clock;
    }

    private List<ActionItem> fixture() {
        return profiles.morgan().weeklyActions();
    }

    /** The student's list. */
    @Transactional(readOnly = true)
    public List<ActionItem> forStudent(long userId) {
        Map<String, StudentActionDone> mine = new HashMap<>();
        for (StudentActionDone row : ticks.findByUserId(userId)) {
            mine.put(row.getActionKey(), row);
        }
        List<ActionItem> list = new ArrayList<>();
        for (ActionItem base : fixture()) {
            StudentActionDone row = mine.get(base.key());
            list.add(row == null ? base : apply(base, row));
        }
        for (StudentAction own : custom.findByUserIdOrderByIdAsc(userId)) {
            list.add(toItem(own));
        }
        return list;
    }

    private ActionItem apply(ActionItem base, StudentActionDone row) {
        if (row.isDone()) {
            return new ActionItem(base.key(), base.title(), base.detail(), "Done " + day(row.getDoneAt()), true);
        }
        // Unticked: a pending action gets its due line back; one the fixture had done has none.
        String meta = base.done() ? "" : base.meta();
        return new ActionItem(base.key(), base.title(), base.detail(), meta, false);
    }

    private ActionItem toItem(StudentAction own) {
        boolean done = own.getDoneAt() != null;
        String meta = done ? "Done " + day(own.getDoneAt()) : own.getDue() == null ? null : "Due " + own.getDue();
        return new ActionItem(CUSTOM_PREFIX + own.getId(), own.getTitle(), own.getDetail(), meta, done);
    }

    private String day(OffsetDateTime when) {
        return DAY.format(when.atZoneSameInstant(clock.getZone()));
    }

    /** Ticks or unticks one action, the fixture's or the student's own, and returns the list. */
    @Transactional
    public List<ActionItem> set(long userId, String key, boolean done) {
        OffsetDateTime now = now();
        Long ownId = customId(key);
        if (ownId != null) {
            if (custom.markDone(ownId, userId, done ? now : null) == 0) {
                throw new NoSuchElementException("That action was not found.");
            }
        } else {
            if (fixture().stream().noneMatch(a -> a.key().equals(key))) {
                throw new NoSuchElementException("That action was not found.");
            }
            ticks.save(new StudentActionDone(userId, key, done, now));
        }
        return forStudent(userId);
    }

    /** Adds an action of the student's own and returns the list. */
    @Transactional
    public List<ActionItem> add(long userId, String title, String detail, String due) {
        String cleanTitle = clean(title);
        if (cleanTitle == null) {
            throw new IllegalArgumentException("Give the action a title.");
        }
        custom.save(new StudentAction(userId, limited(cleanTitle, TITLE_MAX, "The title"),
            limited(clean(detail), DETAIL_MAX, "The details"), limited(clean(due), DUE_MAX, "The due date"), now()));
        return forStudent(userId);
    }

    /** Removes one of the student's own actions; the fixture's cannot be removed. */
    @Transactional
    public List<ActionItem> remove(long userId, String key) {
        Long ownId = customId(key);
        if (ownId == null || custom.deleteOwned(ownId, userId) == 0) {
            throw new NoSuchElementException("That action was not found.");
        }
        return forStudent(userId);
    }

    private OffsetDateTime now() {
        return OffsetDateTime.now(clock).truncatedTo(ChronoUnit.MICROS);
    }

    private static Long customId(String key) {
        if (key == null || !key.startsWith(CUSTOM_PREFIX)) {
            return null;
        }
        try {
            return Long.valueOf(key.substring(CUSTOM_PREFIX.length()));
        } catch (NumberFormatException notAnId) {
            return -1L;
        }
    }

    private static String clean(String text) {
        if (text == null || text.isBlank()) {
            return null;
        }
        return text.strip();
    }

    private static String limited(String text, int max, String what) {
        if (text != null && text.length() > max) {
            throw new IllegalArgumentException(what + " can be at most " + max + " characters.");
        }
        return text;
    }
}
