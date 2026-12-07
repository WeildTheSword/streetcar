package com.streetcar.backend.controller;

import com.streetcar.backend.model.AuthenticatedUser;
import com.streetcar.backend.model.ChatMessageEntry;
import com.streetcar.backend.model.ChatOpenRequest;
import com.streetcar.backend.model.ChatPerson;
import com.streetcar.backend.model.ChatSendRequest;
import com.streetcar.backend.model.ChatSummary;
import com.streetcar.backend.service.ChatHub;
import com.streetcar.backend.service.ChatService;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.util.List;
import java.util.Map;
import java.util.NoSuchElementException;

/**
 * Live chat (SCRUM-196) for every signed-in role, as SecurityConfig allows.
 * Each route is the caller's own: their conversations, and only those they
 * are in (anything else is 403). GET /chat/stream is a server-sent event
 * stream of their new messages and read markers.
 */
@RestController
@RequestMapping("/chat")
public class ChatController {
    private final ChatService chat;
    private final ChatHub hub;

    public ChatController(ChatService chat, ChatHub hub) {
        this.chat = chat;
        this.hub = hub;
    }

    @GetMapping("/conversations")
    public List<ChatSummary> conversations(@AuthenticationPrincipal AuthenticatedUser who) {
        return chat.conversations(who.id());
    }

    @PostMapping("/conversations")
    public ChatSummary open(@RequestBody(required = false) ChatOpenRequest request,
                            @AuthenticationPrincipal AuthenticatedUser who) {
        return chat.open(who.id(), request);
    }

    @GetMapping("/conversations/{id}/messages")
    public List<ChatMessageEntry> messages(@PathVariable long id, @RequestParam(required = false) Long after,
                                           @AuthenticationPrincipal AuthenticatedUser who) {
        return chat.messages(who.id(), id, after);
    }

    @PostMapping("/conversations/{id}/messages")
    @ResponseStatus(HttpStatus.CREATED)
    public ChatMessageEntry send(@PathVariable long id, @RequestBody(required = false) ChatSendRequest request,
                                 @AuthenticationPrincipal AuthenticatedUser who) {
        return chat.send(who.id(), id, request == null ? null : request.body());
    }

    @PostMapping("/conversations/{id}/read")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void read(@PathVariable long id, @AuthenticationPrincipal AuthenticatedUser who) {
        chat.markRead(who.id(), id);
    }

    @GetMapping("/unread")
    public Map<String, Long> unread(@AuthenticationPrincipal AuthenticatedUser who) {
        return Map.of("count", chat.unread(who.id()));
    }

    @GetMapping("/contacts")
    public List<ChatPerson> contacts(@RequestParam(required = false) String q,
                                     @AuthenticationPrincipal AuthenticatedUser who) {
        return chat.contacts(who.id(), q);
    }

    /** Kept open until it times out (30 minutes) or the client leaves; the client then reconnects. */
    @GetMapping("/stream")
    public ResponseEntity<SseEmitter> stream(@AuthenticationPrincipal AuthenticatedUser who) {
        return ResponseEntity.ok()
                .header(HttpHeaders.CACHE_CONTROL, "no-cache")
                // Tells a buffering proxy (nginx and the like) to pass each event on at once.
                .header("X-Accel-Buffering", "no")
                .body(hub.subscribe(who.id()));
    }

    @ExceptionHandler(IllegalArgumentException.class)
    public ResponseEntity<Map<String, String>> invalid(IllegalArgumentException error) {
        return ResponseEntity.badRequest().body(Map.of("message", error.getMessage()));
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ResponseEntity<Map<String, String>> unreadable() {
        return ResponseEntity.badRequest().body(Map.of("message", "That request could not be read."));
    }

    @ExceptionHandler(NoSuchElementException.class)
    public ResponseEntity<Map<String, String>> notFound(NoSuchElementException error) {
        return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("message", error.getMessage()));
    }

    @ExceptionHandler(AccessDeniedException.class)
    public ResponseEntity<Map<String, String>> notAllowed() {
        return ResponseEntity.status(HttpStatus.FORBIDDEN)
                .body(Map.of("message", "You do not have permission to do that."));
    }
}
