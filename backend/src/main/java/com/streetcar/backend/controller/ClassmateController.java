package com.streetcar.backend.controller;

import com.streetcar.backend.model.AuthenticatedUser;
import com.streetcar.backend.model.ClassmateGroup;
import com.streetcar.backend.service.ClassmateService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Map;

/**
 * The other students who have each section on screen saved:
 * GET /me/classmates?keys=12345,23456 answers {"12345": {"total": 3, "people": [...]}}.
 * Student-only, under the /me/** rule in SecurityConfig; the student asking is never listed.
 */
@RestController
@RequestMapping("/me/classmates")
public class ClassmateController {
    private final ClassmateService classmates;

    public ClassmateController(ClassmateService classmates) {
        this.classmates = classmates;
    }

    @GetMapping
    public Map<String, ClassmateGroup> classmates(@RequestParam(required = false) List<String> keys,
                                                  @AuthenticationPrincipal AuthenticatedUser who) {
        return classmates.forKeys(who.id(), keys);
    }

    @ExceptionHandler(IllegalArgumentException.class)
    public ResponseEntity<Map<String, String>> invalid(IllegalArgumentException error) {
        return ResponseEntity.badRequest().body(Map.of("message", error.getMessage()));
    }
}
