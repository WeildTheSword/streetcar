package com.streetcar.backend.controller;

import com.streetcar.backend.model.AuthRequest;
import com.streetcar.backend.model.AuthResponse;
import com.streetcar.backend.model.AuthenticatedUser;
import com.streetcar.backend.model.SessionInfo;
import com.streetcar.backend.model.SignupRequest;
import com.streetcar.backend.service.AuthService;
import com.streetcar.backend.service.DemoResetService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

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
    public ResponseEntity<AuthResponse> signUp(@RequestBody SignupRequest request) {
        return authService.signUp(request)
            .map(ResponseEntity::ok)
            .orElseGet(() -> ResponseEntity.status(409).build());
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
}
