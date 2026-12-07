package com.streetcar.backend.service;

import com.streetcar.backend.model.ChatMessage;
import com.streetcar.backend.model.ChatStreamMessage;
import com.streetcar.backend.model.ChatStreamRead;
import jakarta.annotation.PreDestroy;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.io.IOException;
import java.time.Duration;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.TimeUnit;

/**
 * The open chat streams, by users id: a person can have several at once (the
 * website and the phone). Messages and read markers reach them only once the
 * transaction that wrote them has committed, so nobody is told about a
 * message that was rolled back.
 *
 * The streams are kept in memory. That is enough because the API runs as one
 * instance (Render, one container); a second instance would need a shared
 * channel, such as PostgreSQL LISTEN/NOTIFY, to reach streams held by the other.
 */
@Service
public class ChatHub {
    /** How long a stream stays open before the client has to reconnect. */
    static final Duration STREAM_TIMEOUT = Duration.ofMinutes(30);
    /** How often each stream gets a comment, so proxies and clients see it is alive. */
    static final Duration PING_EVERY = Duration.ofSeconds(20);

    /** A message was saved: everyone in its conversation hears of it. */
    public record MessageSent(ChatMessage message, List<Long> participants) {}

    /** Someone read a conversation up to its newest message: everyone in it hears of it. */
    public record ConversationRead(long conversationId, long readerId, List<Long> participants) {}

    private final Map<Long, Set<SseEmitter>> streams = new ConcurrentHashMap<>();
    private final ScheduledExecutorService pinger = Executors.newSingleThreadScheduledExecutor(runnable -> {
        Thread thread = new Thread(runnable, "chat-ping");
        thread.setDaemon(true);
        return thread;
    });

    public ChatHub() {
        pinger.scheduleAtFixedRate(this::pingAll, PING_EVERY.toSeconds(), PING_EVERY.toSeconds(), TimeUnit.SECONDS);
    }

    /** Opens a stream for this person and says hello on it, so the response starts at once. */
    public SseEmitter subscribe(long userId) {
        SseEmitter emitter = new SseEmitter(STREAM_TIMEOUT.toMillis());
        register(userId, emitter);
        send(userId, emitter, SseEmitter.event().comment(" ping"));
        return emitter;
    }

    /** Keeps this stream for this person until it completes, times out or fails. */
    void register(long userId, SseEmitter emitter) {
        streams.computeIfAbsent(userId, id -> ConcurrentHashMap.newKeySet()).add(emitter);
        emitter.onCompletion(() -> remove(userId, emitter));
        emitter.onError(failure -> remove(userId, emitter));
        emitter.onTimeout(() -> {
            remove(userId, emitter);
            emitter.complete();
        });
    }

    /** How many streams this person has open. */
    public int streamsFor(long userId) {
        Set<SseEmitter> open = streams.get(userId);
        return open == null ? 0 : open.size();
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT, fallbackExecution = true)
    public void onMessage(MessageSent sent) {
        ChatMessage message = sent.message();
        for (long userId : sent.participants()) {
            publish(userId, "message", new ChatStreamMessage(message.getConversationId(), message.viewedBy(userId)));
        }
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT, fallbackExecution = true)
    public void onRead(ConversationRead read) {
        for (long userId : read.participants()) {
            publish(userId, "read", new ChatStreamRead(read.conversationId(), read.readerId()));
        }
    }

    /** Sends a named event with JSON data to every stream this person has open. */
    public void publish(long userId, String event, Object data) {
        Set<SseEmitter> open = streams.get(userId);
        if (open == null) {
            return;
        }
        for (SseEmitter emitter : List.copyOf(open)) {
            send(userId, emitter, SseEmitter.event().name(event).data(data, MediaType.APPLICATION_JSON));
        }
    }

    /** A comment on every open stream; one that cannot take it is dropped. */
    public void pingAll() {
        streams.forEach((userId, open) -> List.copyOf(open)
                .forEach(emitter -> send(userId, emitter, SseEmitter.event().comment(" ping"))));
    }

    private void send(long userId, SseEmitter emitter, SseEmitter.SseEventBuilder event) {
        try {
            emitter.send(event);
        } catch (IOException | IllegalStateException gone) {
            // The client went away, or the stream already finished: the container ends it, so only forget it.
            remove(userId, emitter);
        }
    }

    private void remove(long userId, SseEmitter emitter) {
        streams.computeIfPresent(userId, (id, open) -> {
            open.remove(emitter);
            return open.isEmpty() ? null : open;
        });
    }

    @PreDestroy
    void stop() {
        pinger.shutdownNow();
        streams.values().forEach(open -> open.forEach(SseEmitter::complete));
        streams.clear();
    }
}
