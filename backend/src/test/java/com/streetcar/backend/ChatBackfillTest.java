package com.streetcar.backend;

import com.streetcar.backend.model.ChatOpenRequest;
import com.streetcar.backend.model.Conversation;
import com.streetcar.backend.model.User;
import com.streetcar.backend.repository.ChatConversationRepository;
import com.streetcar.backend.repository.ConversationRepository;
import com.streetcar.backend.repository.UserRepository;
import com.streetcar.backend.service.ChatBackfill;
import com.streetcar.backend.service.ChatService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;

import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

/** ChatBackfill copies every "conversations" row into live chat once, however often the app starts (SCRUM-196). */
@SpringBootTest
class ChatBackfillTest {
    private static final OffsetDateTime WHEN = OffsetDateTime.of(2026, 11, 2, 15, 30, 0, 0, ZoneOffset.UTC);

    @Autowired
    private ChatBackfill backfill;
    @Autowired
    private ChatService chat;
    @Autowired
    private JdbcTemplate jdbc;
    @Autowired
    private UserRepository users;
    @Autowired
    private ConversationRepository conversations;
    @Autowired
    private ChatConversationRepository chats;

    private User alex;
    private User sarah;
    private User rahul;

    @BeforeEach
    void seed() {
        conversations.deleteAll();
        chats.deleteAll();
        users.deleteAll();
        alex = users.save(new User("alex@tulane.edu", null, "STUDENT", "Alex Rivera"));
        sarah = users.save(new User("sarah@tulane.edu", null, "ALUMNI", "Sarah Kim"));
        rahul = users.save(new User("rahul@tulane.edu", null, "ALUMNI", "Rahul Patel"));
    }

    private int count(String table) {
        return jdbc.queryForObject("SELECT COUNT(*) FROM " + table, Integer.class);
    }

    @Test
    void eachConversationBecomesAChatWithTheSnippetAsTheStudentsFirstMessageOnce() {
        // Arrange
        Conversation row = conversations.save(new Conversation(alex, sarah, "reply", "Happy to chat", WHEN, true));

        // Act
        int first = backfill.run();
        int second = backfill.run();

        // Assert
        assertEquals(4, first);
        assertEquals(0, second);
        assertEquals(1, count("chat_conversations"));
        assertEquals(2, count("chat_participants"));
        assertEquals(1, count("chat_messages"));
        Map<String, Object> message = jdbc.queryForMap(
                "SELECT m.sender_id, m.body, m.sent_at, c.legacy_conversation_id, c.updated_at "
                        + "FROM chat_messages m JOIN chat_conversations c ON c.id = m.conversation_id");
        assertEquals(alex.getId(), ((Number) message.get("SENDER_ID")).longValue());
        assertEquals("Happy to chat", message.get("BODY"));
        assertEquals(row.getId(), ((Number) message.get("LEGACY_CONVERSATION_ID")).longValue());
        assertEquals(WHEN.toInstant(), jdbc.queryForObject("SELECT sent_at FROM chat_messages", OffsetDateTime.class).toInstant());
        assertEquals(1, chat.unread(sarah.getId()));
    }

    @Test
    void aPairWhoAlreadyChatKeepTheirConversation() {
        // Arrange
        chat.open(alex.getId(), new ChatOpenRequest(null, sarah.getId(), null));
        conversations.save(new Conversation(alex, sarah, "sent", "Hello", WHEN, false));
        conversations.save(new Conversation(alex, rahul, "sent", "Hi Rahul", WHEN, false));

        // Act
        backfill.run();
        backfill.run();

        // Assert
        assertEquals(2, count("chat_conversations"));
        assertEquals(4, count("chat_participants"));
        assertEquals(1, count("chat_messages"));
    }

    @Test
    void anOpeningMessageSentSinceLiveChatIsNotCopiedAgain() {
        // Arrange
        Conversation row = conversations.save(new Conversation(alex, sarah, "sent", "Hello", WHEN, false));
        chat.deliverOpeningMessage(alex.getId(), sarah.getId(), "Hello", row.getId(), WHEN);

        // Act
        int copied = backfill.run();

        // Assert
        assertEquals(0, copied);
        assertEquals(1, count("chat_messages"));
        assertTrue(chats.findAll().stream().allMatch(c -> row.getId().equals(c.getLegacyConversationId())));
    }
}
