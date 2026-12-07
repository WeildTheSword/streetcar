package com.streetcar.backend.service;

import com.streetcar.backend.model.AuditCourse;
import com.streetcar.backend.model.AuditReading;
import com.streetcar.backend.model.CompletedCourse;
import com.streetcar.backend.model.CompletedCourseEntry;
import com.streetcar.backend.model.DegreeAuditResult;
import com.streetcar.backend.model.TermTotals;
import com.streetcar.backend.model.TranscriptTerm;
import com.streetcar.backend.model.TransferCredit;
import com.streetcar.backend.model.User;
import com.streetcar.backend.repository.CatalogRepository;
import com.streetcar.backend.repository.CompletedCourseRepository;
import com.streetcar.backend.repository.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.NoSuchElementException;
import java.util.Optional;
import java.util.Set;
import java.util.regex.Pattern;

/**
 * A student's past courses: reads an uploaded degree audit or unofficial transcript (nothing
 * is stored from the upload), and saves, replaces and lists the courses the student confirmed.
 */
@Service
public class CompletedCourseService {
    public static final int MAX_PDF_BYTES = 10 * 1024 * 1024;
    static final int MAX_COURSES = 200;
    private static final byte[] PDF_MAGIC = {'%', 'P', 'D', 'F', '-'};
    private static final Pattern CODE = Pattern.compile("^[A-Z]{3,4} \\d{4}[A-Z]?$");
    private static final Pattern LOOSE_CODE = Pattern.compile("^([A-Z]{3,4})[\\s\\-_]*(\\d{4}[A-Z]?)$");
    private static final Set<String> STATUSES = Set.of("COMPLETED", "IN_PROGRESS", "TRANSFER");
    private static final double MAX_CREDITS = 12;
    private static final double MAX_GPA = 4.0;
    private static final double MAX_TRANSFER_HOURS = 200;

    private final DegreeAuditReader reader;
    private final CompletedCourseRepository courses;
    private final CatalogRepository catalog;
    private final UserRepository users;
    private final InProgressScheduleService inProgress;

    public CompletedCourseService(DegreeAuditReader reader, CompletedCourseRepository courses,
                                  CatalogRepository catalog, UserRepository users,
                                  InProgressScheduleService inProgress) {
        this.reader = reader;
        this.courses = courses;
        this.catalog = catalog;
        this.users = users;
        this.inProgress = inProgress;
    }

    /** Reads a degree audit's courses; see {@link #readRecord}. */
    public List<AuditCourse> readAudit(byte[] pdf, boolean consent) {
        return readRecord(pdf, consent, AcademicRecord.DEGREE_AUDIT).courses();
    }

    /**
     * Reads the degree audit or unofficial transcript and returns the courses on it, tidied, and for
     * a transcript each term's notes and printed totals (a note or a row that is not printed, or that
     * cannot be right, comes back null).
     * Nothing is saved: the student reviews the list first. The PDF is only held in memory
     * for the call. Every message names the {@code record} the student uploaded.
     */
    public DegreeAuditResult readRecord(byte[] pdf, boolean consent, AcademicRecord record) {
        if (!consent) {
            throw new IllegalArgumentException(
                    "Please agree to send your " + record.shortNoun() + " to be read before uploading it.");
        }
        if (pdf == null || pdf.length == 0) {
            throw new IllegalArgumentException("Choose a PDF of your " + record.noun() + ".");
        }
        if (pdf.length > MAX_PDF_BYTES) {
            throw DegreeAuditException.tooLarge();
        }
        if (!isPdf(pdf)) {
            throw new IllegalArgumentException(
                    "That file is not a PDF. Save your " + record.noun() + " as a PDF and try again.");
        }
        AuditReading reading;
        try {
            reading = reader.read(pdf);
        } catch (DegreeAuditException error) {
            throw error.about(record);
        }
        if (!reading.isAcademicRecord()) {
            throw DegreeAuditException.notAnAudit().about(record);
        }
        List<AuditCourse> read = new ArrayList<>();
        for (AuditCourse course : reading.courses()) {
            tidy(course).ifPresent(read::add);
        }
        List<TranscriptTerm> terms = new ArrayList<>();
        for (TranscriptTerm term : reading.terms() == null ? List.<TranscriptTerm>of() : reading.terms()) {
            tidy(term).ifPresent(terms::add);
        }
        return new DegreeAuditResult(read, terms);
    }

    /** A transcript term's notes and totals, with blanks and impossible numbers turned into nulls. */
    private static Optional<TranscriptTerm> tidy(TranscriptTerm term) {
        if (term == null || term.term() == null || term.term().isBlank()) {
            return Optional.empty();
        }
        List<TransferCredit> transfers = new ArrayList<>();
        for (TransferCredit credit : term.transferCredits() == null
                ? List.<TransferCredit>of() : term.transferCredits()) {
            if (credit != null && credit.institution() != null && !credit.institution().isBlank()
                    && credit.hours() >= 0 && credit.hours() <= MAX_TRANSFER_HOURS) {
                transfers.add(new TransferCredit(credit.institution().strip(), credit.hours()));
            }
        }
        return Optional.of(new TranscriptTerm(term.term().strip(), term.deansList(), blankToNull(term.program()),
                blankToNull(term.withdrawnOn()), transfers, totals(term.current()), totals(term.cumulative())));
    }

    private static TermTotals totals(TermTotals row) {
        if (row == null || !row.printed() || row.gpa() < 0 || row.gpa() > MAX_GPA || row.earnedHours() < 0
                || row.qualityHours() < 0 || row.qualityPoints() < 0) {
            return null;
        }
        return row;
    }

    /**
     * Replaces the student's saved courses with this reviewed list, and puts the courses they are
     * taking this term on their schedule (SCRUM-188).
     */
    @Transactional
    public List<CompletedCourseEntry> replace(long userId, List<AuditCourse> reviewed) {
        if (reviewed == null) {
            throw new IllegalArgumentException("A list of courses is required.");
        }
        if (reviewed.size() > MAX_COURSES) {
            throw new IllegalArgumentException("A list can hold at most " + MAX_COURSES + " courses.");
        }
        List<AuditCourse> clean = new ArrayList<>();
        for (int i = 0; i < reviewed.size(); i++) {
            clean.add(validated(reviewed.get(i), i + 1));
        }
        User user = users.findById(userId).orElseThrow(() -> new NoSuchElementException("Account not found."));
        courses.deleteForUser(userId);
        courses.saveAll(clean.stream()
                .map(c -> new CompletedCourse(user, c.code(), c.title(), c.term(), c.grade(), c.credits(), c.status()))
                .toList());
        inProgress.addCurrentTerm(userId, clean);
        return entries(clean);
    }

    /** The student's saved courses, in the order they were saved. */
    @Transactional(readOnly = true)
    public List<CompletedCourseEntry> mine(long userId) {
        return entries(courses.findForUser(userId).stream()
                .map(c -> new AuditCourse(c.getCode(), c.getTitle(), c.getTerm(), c.getGrade(), c.getCredits(),
                        c.getStatus()))
                .toList());
    }

    private List<CompletedCourseEntry> entries(List<AuditCourse> list) {
        if (list.isEmpty()) {
            return List.of();
        }
        Set<String> known = Set.copyOf(catalog.findCodes(list.stream().map(AuditCourse::code).distinct().toList()));
        return list.stream()
                .map(c -> new CompletedCourseEntry(c.code(), c.title(), c.term(), c.grade(), c.credits(),
                        c.status(), known.contains(c.code())))
                .toList();
    }

    /**
     * Cleans one line of a reading: a code written 'ACCT2010' or 'acct-2010' becomes 'ACCT 2010'.
     * A line that still has no usable code, or whose credits are out of range, cannot be saved,
     * so it is left out of the review rather than shown and refused later. The student sees every
     * line that is kept.
     */
    private static Optional<AuditCourse> tidy(AuditCourse course) {
        if (course == null || course.code() == null || course.title() == null) {
            return Optional.empty();
        }
        var code = LOOSE_CODE.matcher(course.code().strip().toUpperCase(Locale.ROOT));
        if (!code.matches() || course.credits() < 0 || course.credits() > MAX_CREDITS) {
            return Optional.empty();
        }
        String term = course.term() == null || course.term().isBlank() ? "Unknown term" : course.term().strip();
        String status = course.status() == null ? "COMPLETED" : course.status().strip().toUpperCase(Locale.ROOT);
        if (!STATUSES.contains(status)) {
            status = "COMPLETED";
        }
        Double qualityPoints = course.qualityPoints() != null && course.qualityPoints() >= 0
                && course.qualityPoints() <= MAX_GPA * MAX_CREDITS ? course.qualityPoints() : null;
        return Optional.of(new AuditCourse(code.group(1) + " " + code.group(2), course.title().strip(),
                term, blankToNull(course.grade()), course.credits(), status, qualityPoints));
    }

    private static AuditCourse validated(AuditCourse course, int position) {
        String where = "Course " + position + ": ";
        if (course == null) {
            throw new IllegalArgumentException(where + "is empty.");
        }
        String code = course.code() == null ? "" : course.code().strip();
        if (!CODE.matcher(code).matches()) {
            throw new IllegalArgumentException(where + "the code must look like ACCT 2010.");
        }
        String title = text(course.title(), where + "a title", 200);
        String term = text(course.term(), where + "a term", 40);
        String grade = blankToNull(course.grade());
        if (grade != null && grade.length() > 10) {
            throw new IllegalArgumentException(where + "the grade must be 10 characters or fewer.");
        }
        if (Double.isNaN(course.credits()) || course.credits() < 0 || course.credits() > MAX_CREDITS) {
            throw new IllegalArgumentException(where + "credits must be between 0 and 12.");
        }
        String status = course.status() == null ? "" : course.status().strip();
        if (!STATUSES.contains(status)) {
            throw new IllegalArgumentException(where + "the status must be COMPLETED, IN_PROGRESS or TRANSFER.");
        }
        return new AuditCourse(code, title, term, grade, course.credits(), status);
    }

    private static String text(String value, String field, int max) {
        String trimmed = value == null ? "" : value.strip();
        if (trimmed.isEmpty() || trimmed.length() > max) {
            throw new IllegalArgumentException(field + " of 1 to " + max + " characters is required.");
        }
        return trimmed;
    }

    private static String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value.strip();
    }

    private static boolean isPdf(byte[] bytes) {
        if (bytes.length < PDF_MAGIC.length) {
            return false;
        }
        for (int i = 0; i < PDF_MAGIC.length; i++) {
            if (bytes[i] != PDF_MAGIC[i]) {
                return false;
            }
        }
        return true;
    }
}
