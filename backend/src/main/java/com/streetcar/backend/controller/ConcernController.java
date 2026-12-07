package com.streetcar.backend.controller;

import com.streetcar.backend.model.AuthenticatedUser;
import com.streetcar.backend.model.Concern;
import com.streetcar.backend.model.ConcernsRequest;
import com.streetcar.backend.model.VoiceAvailability;
import com.streetcar.backend.model.VoiceConcerns;
import com.streetcar.backend.service.ConcernService;
import com.streetcar.backend.service.VoiceConcernService;
import com.streetcar.backend.service.VoiceException;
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
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MaxUploadSizeExceededException;
import org.springframework.web.multipart.MultipartException;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.multipart.support.MissingServletRequestPartException;

import java.io.IOException;
import java.util.List;
import java.util.Map;

/**
 * What a student has on their mind (SCRUM-201): their saved concerns under /me/concerns, and a recording turned
 * into proposed concerns under /me/voice. Student-only, by the /me/** rule in SecurityConfig. The recording and
 * its transcript are never stored.
 */
@RestController
public class ConcernController {
    private final ConcernService concerns;
    private final VoiceConcernService voice;

    public ConcernController(ConcernService concerns, VoiceConcernService voice) {
        this.concerns = concerns;
        this.voice = voice;
    }

    @GetMapping("/me/concerns")
    public List<Concern> mine(@AuthenticationPrincipal AuthenticatedUser who) {
        return concerns.forStudent(who.id());
    }

    /** Replaces the student's concerns with the list sent, zero to six of them. */
    @PutMapping("/me/concerns")
    public List<Concern> save(@RequestBody ConcernsRequest request, @AuthenticationPrincipal AuthenticatedUser who) {
        return concerns.replace(who.id(), request == null ? null : request.concerns());
    }

    @GetMapping("/me/voice")
    public VoiceAvailability availability() {
        return new VoiceAvailability(voice.available());
    }

    /** Transcribes the recording and proposes concerns from it. Nothing is saved. */
    @PostMapping(value = "/me/voice/concerns", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public VoiceConcerns propose(@RequestPart("file") MultipartFile file) throws IOException {
        if (!voice.available()) {
            throw VoiceException.notSetUp();
        }
        // Checked before the file is read into memory.
        if (file.getSize() > VoiceConcernService.MAX_AUDIO_BYTES) {
            throw VoiceException.tooLarge();
        }
        return voice.propose(file.getBytes());
    }

    @ExceptionHandler(VoiceException.class)
    public ResponseEntity<Map<String, String>> failed(VoiceException error) {
        HttpStatus status = switch (error.kind()) {
            case NOT_SET_UP -> HttpStatus.SERVICE_UNAVAILABLE;
            case UNREADABLE_AUDIO -> HttpStatus.BAD_REQUEST;
            case UNSUPPORTED_AUDIO -> HttpStatus.UNSUPPORTED_MEDIA_TYPE;
            case TOO_LARGE -> HttpStatus.PAYLOAD_TOO_LARGE;
            case NOTHING_SAID -> HttpStatus.UNPROCESSABLE_ENTITY;
            case PROVIDER_FAILED -> HttpStatus.BAD_GATEWAY;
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
        return failed(VoiceException.tooLarge());
    }

    /** No file part, or a request that is not multipart at all. */
    @ExceptionHandler({MultipartException.class, MissingServletRequestPartException.class})
    public ResponseEntity<Map<String, String>> noFile() {
        return ResponseEntity.badRequest().body(Map.of("message", "Record something first."));
    }
}
