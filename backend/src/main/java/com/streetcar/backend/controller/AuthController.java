package com.streetcar.backend.controller;

import com.streetcar.backend.model.AuthRequest;
import com.streetcar.backend.model.AuthResponse;
import com.streetcar.backend.model.AuthenticatedUser;
import com.streetcar.backend.model.SessionInfo;
import com.streetcar.backend.model.SignupRequest;
import com.streetcar.backend.service.AuthService;
import com.streetcar.backend.service.DemoResetService;
import com.streetcar.backend.service.AdvisorNotAllowedException;
import com.streetcar.backend.service.EmailNotConfirmedException;
import com.streetcar.backend.service.SupabaseUnavailableException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
@RequestMapping("/auth")
public class AuthController {

    private final AuthService authService;
    private final DemoResetService demoReset;

    public AuthController(AuthService authService, DemoResetService demoReset) {
        this.authService = authService;
        this.demoReset = demoReset;
    }

    @PostMapping("/login")
    public ResponseEntity<AuthResponse> login(@RequestBody AuthRequest request) {
        return authService.signIn(request)
            .map(ResponseEntity::ok)
            .orElseGet(() -> ResponseEntity.status(401).build());
    }

    @PostMapping("/signup")
    public ResponseEntity<?> signUp(@RequestBody SignupRequest request) {
        try {
            return authService.signUp(request)
                .map(ResponseEntity::ok)
                .orElseGet(() -> ResponseEntity.status(409).build());
        } catch (EmailNotConfirmedException created) {
            return message(HttpStatus.ACCEPTED, created);
        }
    }

    /** Who the request's token belongs to. Supabase's tokens carry no role of ours, so the frontend asks. */
    @GetMapping("/me")
    public ResponseEntity<SessionInfo> me(@AuthenticationPrincipal AuthenticatedUser who) {
        return ResponseEntity.of(authService.currentSession(who));
    }

    /** Puts the demo back to its opening state so the splash can be shown again. */
    @PostMapping("/reset")
    public ResponseEntity<Void> reset() {
        demoReset.reset();
        return ResponseEntity.noContent().build();
    }

    /** Signing in before confirming the email. Signing up answers 202 instead: that worked. */
    @ExceptionHandler(EmailNotConfirmedException.class)
    public ResponseEntity<Map<String, String>> notConfirmed(EmailNotConfirmedException error) {
        return message(HttpStatus.FORBIDDEN, error);
    }

    /** An advisor sign-up with an email that is not on the advisor list. */
    @ExceptionHandler(AdvisorNotAllowedException.class)
    public ResponseEntity<Map<String, String>> notAnAdvisor(AdvisorNotAllowedException error) {
        return message(HttpStatus.FORBIDDEN, error);
    }

    @ExceptionHandler(IllegalArgumentException.class)
    public ResponseEntity<Map<String, String>> invalidDetails(IllegalArgumentException error) {
        return message(HttpStatus.BAD_REQUEST, error);
    }

    @ExceptionHandler(SupabaseUnavailableException.class)
    public ResponseEntity<Map<String, String>> unavailable(SupabaseUnavailableException error) {
        return message(HttpStatus.SERVICE_UNAVAILABLE, error);
    }

    private static ResponseEntity<Map<String, String>> message(HttpStatus status, RuntimeException error) {
        return ResponseEntity.status(status).body(Map.of("message", error.getMessage()));
    }
}
