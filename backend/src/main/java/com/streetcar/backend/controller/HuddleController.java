package com.streetcar.backend.controller;

import com.streetcar.backend.model.AuthenticatedUser;
import com.streetcar.backend.model.Huddle;
import com.streetcar.backend.service.HuddleService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

/**
 * The huddle of the signed-in user's appointment under way (SCRUM-163). Open to
 * students and advisors (SecurityConfig lists it ahead of the student-only
 * /me/**); scoped to the id in the token, so only the appointment's two people
 * reach it.
 */
@RestController
@RequestMapping("/me/huddle")
public class HuddleController {
    private static final Map<String, String> NONE_UNDER_WAY = Map.of("message", "There is no huddle under way right now.");

    private final HuddleService huddles;

    public HuddleController(HuddleService huddles) {
        this.huddles = huddles;
    }

    /** The huddle under way, or 204 when there is none. */
    @GetMapping
    public ResponseEntity<Huddle> current(@AuthenticationPrincipal AuthenticatedUser who) {
        return huddles.current(who.id()).map(ResponseEntity::ok).orElseGet(() -> ResponseEntity.noContent().build());
    }

    /** Joins it; 404 when there is none to join. */
    @PostMapping("/join")
    public ResponseEntity<?> join(@AuthenticationPrincipal AuthenticatedUser who) {
        return huddles.join(who.id()).<ResponseEntity<?>>map(ResponseEntity::ok)
                .orElseGet(() -> ResponseEntity.status(HttpStatus.NOT_FOUND).body(NONE_UNDER_WAY));
    }

    /** Leaves it; 204 when it has already ended. */
    @PostMapping("/leave")
    public ResponseEntity<Huddle> leave(@AuthenticationPrincipal AuthenticatedUser who) {
        return huddles.leave(who.id()).map(ResponseEntity::ok).orElseGet(() -> ResponseEntity.noContent().build());
    }
}
