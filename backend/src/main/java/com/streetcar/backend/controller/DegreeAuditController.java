package com.streetcar.backend.controller;

import com.streetcar.backend.model.AuditCourse;
import com.streetcar.backend.model.AuthenticatedUser;
import com.streetcar.backend.model.CompletedCourseEntry;
import com.streetcar.backend.model.DegreeAuditResult;
import com.streetcar.backend.service.AcademicRecord;
import com.streetcar.backend.service.CompletedCourseService;
import com.streetcar.backend.service.DegreeAuditException;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MaxUploadSizeExceededException;
import org.springframework.web.multipart.MultipartException;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.multipart.support.MissingServletRequestPartException;

import java.io.IOException;
import java.util.List;
import java.util.Map;
import java.util.NoSuchElementException;

/**
 * A student's past courses, read from an unofficial degree audit or unofficial transcript PDF. Student-only,
 * enforced in SecurityConfig; everything is scoped to the id in the student's token.
 */
@RestController
@RequestMapping("/me")
public class DegreeAuditController {
    private final CompletedCourseService completed;

    public DegreeAuditController(CompletedCourseService completed) {
        this.completed = completed;
    }

    /** Reads a degree audit PDF and returns the courses on it for the student to review. Nothing is stored. */
    @PostMapping(value = "/degree-audit", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public DegreeAuditResult read(@RequestPart("file") MultipartFile file,
                                  @RequestParam(required = false) String consent) throws IOException {
        return read(file, consent, AcademicRecord.DEGREE_AUDIT);
    }

    /**
     * The same read for an unofficial transcript PDF (the phone's onboarding), with the same consent,
     * PDF and size checks; every message names the transcript. Nothing is stored.
     */
    @PostMapping(value = "/transcript", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public DegreeAuditResult readTranscript(@RequestPart("file") MultipartFile file,
                                            @RequestParam(required = false) String consent) throws IOException {
        return read(file, consent, AcademicRecord.TRANSCRIPT);
    }

    private DegreeAuditResult read(MultipartFile file, String consent, AcademicRecord record) throws IOException {
        // Checked before the file is touched, so nothing is read without the student's agreement.
        boolean agreed = "true".equalsIgnoreCase(consent);
        if (agreed && file.getSize() > CompletedCourseService.MAX_PDF_BYTES) {
            throw DegreeAuditException.tooLarge();
        }
        return completed.readRecord(agreed ? file.getBytes() : null, agreed, record);
    }

    @PutMapping("/completed-courses")
    public List<CompletedCourseEntry> save(@RequestBody List<AuditCourse> reviewed,
                                           @AuthenticationPrincipal AuthenticatedUser who) {
        return completed.replace(who.id(), reviewed);
    }

    @GetMapping("/completed-courses")
    public List<CompletedCourseEntry> list(@AuthenticationPrincipal AuthenticatedUser who) {
        return completed.mine(who.id());
    }

    @ExceptionHandler(DegreeAuditException.class)
    public ResponseEntity<Map<String, String>> audit(DegreeAuditException error) {
        return respond(error);
    }

    /** The status each kind of failed read answers with, shared with the resume upload. */
    static ResponseEntity<Map<String, String>> respond(DegreeAuditException error) {
        HttpStatus status = switch (error.kind()) {
            case NOT_SET_UP -> HttpStatus.SERVICE_UNAVAILABLE;
            case UNREADABLE -> HttpStatus.BAD_GATEWAY;
            case NOT_AN_AUDIT -> HttpStatus.UNPROCESSABLE_ENTITY;
            case TOO_LARGE -> HttpStatus.PAYLOAD_TOO_LARGE;
        };
        return ResponseEntity.status(status).body(Map.of("message", error.getMessage()));
    }

    @ExceptionHandler(IllegalArgumentException.class)
    public ResponseEntity<Map<String, String>> invalid(IllegalArgumentException error) {
        return ResponseEntity.badRequest().body(Map.of("message", error.getMessage()));
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ResponseEntity<Map<String, String>> unreadable() {
        return ResponseEntity.badRequest().body(Map.of("message", "That request could not be read."));
    }

    @ExceptionHandler(MaxUploadSizeExceededException.class)
    public ResponseEntity<Map<String, String>> tooLarge() {
        return audit(DegreeAuditException.tooLarge());
    }

    /** No file part, or a request that is not multipart at all. */
    @ExceptionHandler({MultipartException.class, MissingServletRequestPartException.class})
    public ResponseEntity<Map<String, String>> noFile(HttpServletRequest request) {
        AcademicRecord record = request.getRequestURI().endsWith("/transcript")
                ? AcademicRecord.TRANSCRIPT
                : AcademicRecord.DEGREE_AUDIT;
        return ResponseEntity.badRequest().body(Map.of("message", "Choose a PDF of your " + record.noun() + "."));
    }

    @ExceptionHandler(NoSuchElementException.class)
    public ResponseEntity<Map<String, String>> notFound(NoSuchElementException error) {
        return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("message", error.getMessage()));
    }
}
