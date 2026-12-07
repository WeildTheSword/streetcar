package com.streetcar.backend.service;

import com.streetcar.backend.model.ChatMessage;
import com.streetcar.backend.model.ChatMessageEntry;
import com.streetcar.backend.model.ChatStreamMessage;
import com.streetcar.backend.model.ChatStreamRead;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.web.servlet.mvc.method.annotation.ResponseBodyEmitter.DataWithMediaType;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.io.IOException;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

class ChatHubTest {
    private final ChatHub hub = new ChatHub();

    @AfterEach
    void stop() {
        hub.stop();
    }

    /** A stream that keeps what is sent on it, or fails every send once broken. */
    private static class Recorder extends SseEmitter {
        final List<List<DataWithMediaType>> events = new ArrayList<>();
        boolean broken;

        @Override
        public void send(SseEventBuilder builder) throws IOException {
            if (broken) {
                throw new IOException("client went away");
            }
            events.add(List.copyOf(builder.build()));
        }

        /** Every text part and data object sent, in order. */
        List<Object> parts() {
            return events.stream().flatMap(List::stream).map(DataWithMediaType::getData).toList();
        }
    }

    private static ChatMessage message(long id, long conversationId, long sender) {
        ChatMessage message = new ChatMessage(conversationId, sender, "Hello", OffsetDateTime.parse("2026-12-07T09:00:00-06:00"));
        ReflectionTestUtils.setField(message, "id", id);
        return message;
    }

    @Test
    void aSentMessageReachesTheOtherPersonsStreamsWithMineForThem() {
        // Arrange
        Recorder web = new Recorder();
        Recorder phone = new Recorder();
        Recorder sender = new Recorder();
        hub.register(20, web);
        hub.register(20, phone);
        hub.register(5, sender);

        // Act
        hub.onMessage(new ChatHub.MessageSent(message(11, 1, 5), List.of(5L, 20L)));

        // Assert
        ChatStreamMessage forSarah = new ChatStreamMessage(1,
                new ChatMessageEntry(11, 1, 5, false, "Hello", OffsetDateTime.parse("2026-12-07T09:00:00-06:00")));
        assertTrue(web.parts().contains(forSarah));
        assertTrue(phone.parts().contains(forSarah));
        assertTrue(web.parts().contains("event:message\ndata:"));
        assertTrue(sender.parts().stream().anyMatch(part ->
                part instanceof ChatStreamMessage pushed && pushed.message().mine()));
    }

    @Test
    void aReadMarkerReachesEveryoneInTheConversation() {
        // Arrange
        Recorder sarah = new Recorder();
        hub.register(20, sarah);

        // Act
        hub.onRead(new ChatHub.ConversationRead(1, 5, List.of(5L, 20L)));

        // Assert
        assertTrue(sarah.parts().contains(new ChatStreamRead(1, 5)));
        assertTrue(sarah.parts().contains("event:read\ndata:"));
    }

    @Test
    void aPingIsACommentOnEveryStream() {
        // Arrange
        Recorder stream = new Recorder();
        hub.register(5, stream);

        // Act
        hub.pingAll();

        // Assert
        assertEquals(List.of(": ping\n\n"), stream.parts());
    }

    @Test
    void aStreamThatCannotBeWrittenIsForgotten() {
        // Arrange
        Recorder alive = new Recorder();
        Recorder gone = new Recorder();
        gone.broken = true;
        hub.register(5, alive);
        hub.register(5, gone);

        // Act
        hub.publish(5, "read", new ChatStreamRead(1, 20));

        // Assert
        assertEquals(1, hub.streamsFor(5));
        assertEquals(MediaType.APPLICATION_JSON, alive.events.get(0).get(1).getMediaType());
    }

    @Test
    void publishingToSomeoneWithNoStreamDoesNothing() {
        // Act
        hub.publish(77, "read", new ChatStreamRead(1, 20));

        // Assert
        assertEquals(0, hub.streamsFor(77));
    }

    @Test
    void subscribingOpensAStreamForThatPerson() {
        // Act
        SseEmitter emitter = hub.subscribe(5);

        // Assert
        assertEquals(1, hub.streamsFor(5));
        assertEquals(ChatHub.STREAM_TIMEOUT.toMillis(), emitter.getTimeout());
    }
}
