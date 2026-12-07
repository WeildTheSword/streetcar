package com.streetcar.backend.controller;

import com.streetcar.backend.model.ActionItem;
import com.streetcar.backend.model.AuthenticatedUser;
import com.streetcar.backend.service.WeeklyActionService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Map;
import java.util.NoSuchElementException;

/** The signed-in student's "this week" list: tick, add and remove. Student-only through /me/**. */
@RestController
@RequestMapping("/me/weekly-actions")
public class WeeklyActionController {
    /** `done` is required. */
    public record Tick(Boolean done) {}

    public record NewAction(String title, String detail, String due) {}

    private final WeeklyActionService actions;

    public WeeklyActionController(WeeklyActionService actions) {
        this.actions = actions;
    }

    @PutMapping("/{key}")
    public List<ActionItem> tick(@PathVariable String key, @RequestBody Tick body,
                                 @AuthenticationPrincipal AuthenticatedUser who) {
        if (body.done() == null) {
            throw new IllegalArgumentException("Say whether the action is done.");
        }
        return actions.set(who.id(), key, body.done());
    }

    @PostMapping
    public ResponseEntity<List<ActionItem>> add(@RequestBody NewAction body,
                                                @AuthenticationPrincipal AuthenticatedUser who) {
        return ResponseEntity.status(HttpStatus.CREATED)
            .body(actions.add(who.id(), body.title(), body.detail(), body.due()));
    }

    @DeleteMapping("/{key}")
    public List<ActionItem> remove(@PathVariable String key, @AuthenticationPrincipal AuthenticatedUser who) {
        return actions.remove(who.id(), key);
    }

    @ExceptionHandler(NoSuchElementException.class)
    public ResponseEntity<Map<String, String>> notFound(NoSuchElementException error) {
        return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("message", error.getMessage()));
    }

    @ExceptionHandler(IllegalArgumentException.class)
    public ResponseEntity<Map<String, String>> invalid(IllegalArgumentException error) {
        return ResponseEntity.badRequest().body(Map.of("message", error.getMessage()));
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ResponseEntity<Map<String, String>> unreadable() {
        return ResponseEntity.badRequest().body(Map.of("message", "That request could not be read."));
    }
}
