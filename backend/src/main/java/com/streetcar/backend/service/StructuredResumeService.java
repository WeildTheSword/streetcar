package com.streetcar.backend.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.json.JsonMapper;
import com.streetcar.backend.model.AuthenticatedUser;
import com.streetcar.backend.model.ResumeBullet;
import com.streetcar.backend.model.ResumeEntryItem;
import com.streetcar.backend.model.ResumeHeader;
import com.streetcar.backend.model.ResumeReading;
import com.streetcar.backend.model.ResumeSection;
import com.streetcar.backend.model.StructuredResume;
import com.streetcar.backend.model.StudentResume;
import com.streetcar.backend.repository.ChatParticipantRepository;
import com.streetcar.backend.repository.ConversationRepository;
import com.streetcar.backend.repository.StudentResumeRepository;
import com.streetcar.backend.repository.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.OffsetDateTime;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.NoSuchElementException;
import java.util.Objects;
import java.util.Optional;

/**
 * A student's resume read from a PDF (SCRUM-195): reads it with Claude, saves the sections as JSON
 * (never the PDF), and decides who may open it: the student their own, an advisor any student's, and an
 * alum only the resume of a student who has a conversation with them, an older one or one in live chat
 * where the student has written (SCRUM-224).
 */
@Service
public class StructuredResumeService {
    private static final Logger LOG = LoggerFactory.getLogger(StructuredResumeService.class);
    private static final AcademicRecord RECORD = AcademicRecord.RESUME;
    private static final byte[] PDF_MAGIC = {'%', 'P', 'D', 'F', '-'};
    private static final JsonMapper JSON = JsonMapper.builder().build();

    private final ResumeReader reader;
    private final StudentResumeRepository stored;
    private final UserRepository users;
    private final ConversationRepository conversations;
    private final ChatParticipantRepository chatParticipants;
    private final Clock clock;

    public StructuredResumeService(ResumeReader reader, StudentResumeRepository stored, UserRepository users,
                                   ConversationRepository conversations,
                                   ChatParticipantRepository chatParticipants, Clock clock) {
        this.reader = reader;
        this.stored = stored;
        this.users = users;
        this.conversations = conversations;
        this.chatParticipants = chatParticipants;
        this.clock = clock;
    }

    /** Reads the PDF, with the same consent, PDF and size checks as a transcript. Nothing is saved. */
    public ResumeReading read(byte[] pdf, boolean consent) {
        if (!consent) {
            throw new IllegalArgumentException(
                    "Please agree to send your " + RECORD.shortNoun() + " to be read before uploading it.");
        }
        if (pdf == null || pdf.length == 0) {
            throw new IllegalArgumentException("Choose a PDF of your " + RECORD.noun() + ".");
        }
        if (pdf.length > CompletedCourseService.MAX_PDF_BYTES) {
            throw DegreeAuditException.tooLarge();
        }
        if (!isPdf(pdf)) {
            throw new IllegalArgumentException(
                    "That file is not a PDF. Save your " + RECORD.noun() + " as a PDF and try again.");
        }
        ResumeReading reading;
        try {
            reading = reader.read(pdf);
        } catch (DegreeAuditException error) {
            throw error.about(RECORD);
        }
        if (!reading.isResume()) {
            throw DegreeAuditException.notAnAudit().about(RECORD);
        }
        return tidy(reading);
    }

    /** Reads the PDF and saves the reading as the student's resume, replacing any earlier one. */
    @Transactional
    public StructuredResume readAndSave(long userId, byte[] pdf, boolean consent, String fileName) {
        ResumeReading reading = read(pdf, consent);
        users.findById(userId).orElseThrow(() -> new NoSuchElementException("Account not found."));
        String data;
        try {
            data = JSON.writeValueAsString(reading);
        } catch (JsonProcessingException error) {
            throw DegreeAuditException.unreadable().about(RECORD);
        }
        if (data.length() > StudentResume.MAX_DATA) {
            throw DegreeAuditException.unreadable().about(RECORD);
        }
        String name = fileName == null || fileName.isBlank() ? "resume.pdf" : fileName.strip();
        name = name.length() > 255 ? name.substring(0, 255) : name;
        OffsetDateTime now = OffsetDateTime.now(clock).truncatedTo(ChronoUnit.MICROS);
        stored.save(new StudentResume(userId, data, name, now));
        return new StructuredResume(reading.header(), reading.sections(), name, now);
    }

    /** The saved structured resume, if there is one and it can still be read. */
    @Transactional(readOnly = true)
    public Optional<StructuredResume> find(long userId) {
        return stored.findById(userId).flatMap(row -> {
            try {
                ResumeReading reading = JSON.readValue(row.getData(), ResumeReading.class);
                return Optional.of(new StructuredResume(reading.header(), reading.sections(), row.getFileName(),
                        row.getUpdatedAt()));
            } catch (JsonProcessingException error) {
                LOG.warn("A stored resume could not be read for account {}", row.getUserId());
                return Optional.empty();
            }
        });
    }

    /** Removes the student's saved resume; nothing happens when there is none. */
    @Transactional
    public void clear(long userId) {
        stored.deleteById(userId);
    }

    /**
     * A student's resume as {@code viewer} may see it: empty when none is saved. A student gets only their
     * own, an advisor any student's (404 for an id that is not a student), an alum a student who has a
     * conversation with them (an older one, or a chat the student has written in); everyone else is refused.
     */
    @Transactional(readOnly = true)
    public Optional<StructuredResume> forViewer(AuthenticatedUser viewer, long studentId) {
        switch (viewer.role()) {
            case "STUDENT" -> {
                if (viewer.id() != studentId) {
                    throw denied();
                }
            }
            case "ADVISOR" -> users.findById(studentId)
                    .filter(user -> AccountRole.STUDENT.name().equals(user.getRole()))
                    .orElseThrow(() -> new NoSuchElementException("Student not found."));
            case "ALUMNI" -> {
                if (!conversations.existsByStudentIdAndAlumnusId(studentId, viewer.id())
                        && !chatParticipants.studentsWhoWroteTo(viewer.id()).contains(studentId)) {
                    throw denied();
                }
            }
            default -> throw denied();
        }
        return find(studentId);
    }

    private static AccessDeniedException denied() {
        return new AccessDeniedException("You do not have permission to do that.");
    }

    /** Fills every gap with an empty string or list so the pages never meet a null; the wording is untouched. */
    private static ResumeReading tidy(ResumeReading reading) {
        ResumeHeader header = reading.header() == null
                ? new ResumeHeader("", "")
                : new ResumeHeader(text(reading.header().name()), text(reading.header().contactLine()));
        List<ResumeSection> sections = list(reading.sections()).stream()
                .filter(Objects::nonNull)
                .map(section -> new ResumeSection(text(section.title()), list(section.entries()).stream()
                        .filter(Objects::nonNull)
                        .map(StructuredResumeService::tidy)
                        .toList()))
                .toList();
        return new ResumeReading(true, header, sections);
    }

    private static ResumeEntryItem tidy(ResumeEntryItem entry) {
        return new ResumeEntryItem(text(entry.mark()), text(entry.heading()), text(entry.role()),
                text(entry.place()), text(entry.dates()), list(entry.bullets()).stream()
                .filter(Objects::nonNull)
                .map(bullet -> new ResumeBullet(text(bullet.lead()), text(bullet.rest())))
                .toList());
    }

    private static String text(String value) {
        return value == null ? "" : value;
    }

    private static <T> List<T> list(List<T> value) {
        return value == null ? List.of() : value;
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
