package com.streetcar.backend.controller;

import com.streetcar.backend.model.AuthenticatedUser;
import com.streetcar.backend.model.StructuredResume;
import com.streetcar.backend.service.CompletedCourseService;
import com.streetcar.backend.service.DegreeAuditException;
import com.streetcar.backend.service.StructuredResumeService;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MaxUploadSizeExceededException;
import org.springframework.web.multipart.MultipartException;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.multipart.support.MissingServletRequestPartException;

import java.io.IOException;
import java.util.Map;
import java.util.NoSuchElementException;

/**
 * The resume read from a PDF. A student uploads, reads and removes their own under /me/resume (student-only,
 * enforced in SecurityConfig); GET /resumes/{studentId} is for the student, an advisor or an alum, and the
 * service decides which student each may open.
 */
@RestController
public class StructuredResumeController {
    private final StructuredResumeService resumes;

    public StructuredResumeController(StructuredResumeService resumes) {
        this.resumes = resumes;
    }

    /** Reads the resume PDF, saves the reading as the student's resume and returns it. The PDF is not stored. */
    @PostMapping(value = "/me/resume/pdf", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public StructuredResume upload(@RequestPart("file") MultipartFile file,
                                   @RequestParam(required = false) String consent,
                                   @AuthenticationPrincipal AuthenticatedUser who) throws IOException {
        // Checked before the file is touched, so nothing is read without the student's agreement.
        boolean agreed = "true".equalsIgnoreCase(consent);
        if (agreed && file.getSize() > CompletedCourseService.MAX_PDF_BYTES) {
            throw DegreeAuditException.tooLarge();
        }
        return resumes.readAndSave(who.id(), agreed ? file.getBytes() : null, agreed, file.getOriginalFilename());
    }

    @GetMapping("/me/resume/structured")
    public ResponseEntity<StructuredResume> mine(@AuthenticationPrincipal AuthenticatedUser who) {
        return answer(resumes.find(who.id()));
    }

    @DeleteMapping("/me/resume/structured")
    public ResponseEntity<Void> clear(@AuthenticationPrincipal AuthenticatedUser who) {
        resumes.clear(who.id());
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/resumes/{studentId}")
    public ResponseEntity<StructuredResume> forStudent(@PathVariable long studentId,
                                                       @AuthenticationPrincipal AuthenticatedUser who) {
        return answer(resumes.forViewer(who, studentId));
    }

    private static ResponseEntity<StructuredResume> answer(java.util.Optional<StructuredResume> resume) {
        return resume.map(ResponseEntity::ok).orElseGet(() -> ResponseEntity.noContent().build());
    }

    @ExceptionHandler(DegreeAuditException.class)
    public ResponseEntity<Map<String, String>> audit(DegreeAuditException error) {
        return DegreeAuditController.respond(error);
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
        return DegreeAuditController.respond(DegreeAuditException.tooLarge());
    }

    /** No file part, or a request that is not multipart at all. */
    @ExceptionHandler({MultipartException.class, MissingServletRequestPartException.class})
    public ResponseEntity<Map<String, String>> noFile() {
        return ResponseEntity.badRequest().body(Map.of("message", "Choose a PDF of your resume."));
    }

    @ExceptionHandler(NoSuchElementException.class)
    public ResponseEntity<Map<String, String>> notFound(NoSuchElementException error) {
        return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("message", error.getMessage()));
    }
}
