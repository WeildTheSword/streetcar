package com.streetcar.backend;

import com.streetcar.backend.model.ChatOpenRequest;
import com.streetcar.backend.model.ChatSummary;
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

import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.Callable;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;

/** A pair of people has one chat conversation, even when both open it at once (SCRUM-199). */
@SpringBootTest
class ChatOneConversationPerPairTest {
    @Autowired
    private ChatService chat;
    @Autowired
    private ChatBackfill backfill;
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

    @BeforeEach
    void seed() {
        conversations.deleteAll();
        chats.deleteAll();
        users.deleteAll();
        alex = users.save(new User("alex@tulane.edu", null, "STUDENT", "Alex Rivera"));
        sarah = users.save(new User("sarah@tulane.edu", null, "ALUMNI", "Sarah Kim"));
    }

    private int count(String table) {
        return jdbc.queryForObject("SELECT COUNT(*) FROM " + table, Integer.class);
    }

    @Test
    void openingTheSamePairTwiceReturnsTheSameConversationFromEitherSide() {
        // Arrange
        ChatOpenRequest toSarah = new ChatOpenRequest(null, sarah.getId(), null);
        ChatOpenRequest toAlex = new ChatOpenRequest(null, null, alex.getId());

        // Act
        ChatSummary first = chat.open(alex.getId(), toSarah);
        ChatSummary second = chat.open(alex.getId(), toSarah);
        ChatSummary fromSarah = chat.open(sarah.getId(), toAlex);

        // Assert
        assertEquals(first.id(), second.id());
        assertEquals(first.id(), fromSarah.id());
        assertEquals(1, count("chat_conversations"));
        assertEquals(alex.getId() + ":" + sarah.getId(),
                jdbc.queryForObject("SELECT pair_key FROM chat_conversations", String.class));
    }

    @Test
    void twoPeopleOpeningTheirConversationAtTheSameTimeEndUpWithOne() throws Exception {
        // Arrange
        int attempts = 8;
        ExecutorService pool = Executors.newFixedThreadPool(attempts);
        CountDownLatch go = new CountDownLatch(1);
        List<Future<Long>> opened = new ArrayList<>();
        for (int i = 0; i < attempts; i++) {
            boolean fromAlex = i % 2 == 0;
            Callable<Long> open = () -> {
                go.await();
                return fromAlex
                        ? chat.open(alex.getId(), new ChatOpenRequest(null, sarah.getId(), null)).id()
                        : chat.open(sarah.getId(), new ChatOpenRequest(null, null, alex.getId())).id();
            };
            opened.add(pool.submit(open));
        }

        // Act
        go.countDown();
        List<Long> ids = new ArrayList<>();
        for (Future<Long> future : opened) {
            ids.add(future.get(30, TimeUnit.SECONDS));
        }
        pool.shutdown();

        // Assert
        assertEquals(1, ids.stream().distinct().count());
        assertEquals(1, count("chat_conversations"));
        assertEquals(2, count("chat_participants"));
    }

    @Test
    void theBackfillKeysTheOldestOfAPairThatAlreadyHasTwoAndLeavesTheOtherAlone() {
        // Arrange: two conversations for one pair, as the old race could make, with no keys yet
        long older = insertUnkeyedConversation();
        long newer = insertUnkeyedConversation();
        for (long id : new long[] {older, newer}) {
            jdbc.update("INSERT INTO chat_participants (conversation_id, user_id) VALUES (?, ?)", id, alex.getId());
            jdbc.update("INSERT INTO chat_participants (conversation_id, user_id) VALUES (?, ?)", id, sarah.getId());
        }

        // Act
        backfill.run();
        backfill.run();

        // Assert
        assertEquals(alex.getId() + ":" + sarah.getId(),
                jdbc.queryForObject("SELECT pair_key FROM chat_conversations WHERE id = ?", String.class, older));
        assertNull(jdbc.queryForObject("SELECT pair_key FROM chat_conversations WHERE id = ?", String.class, newer));
        assertEquals(2, count("chat_conversations"));
    }

    private long insertUnkeyedConversation() {
        jdbc.update("INSERT INTO chat_conversations (created_at, updated_at) VALUES (CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)");
        return jdbc.queryForObject("SELECT MAX(id) FROM chat_conversations", Long.class);
    }
}
