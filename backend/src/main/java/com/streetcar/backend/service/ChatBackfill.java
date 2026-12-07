package com.streetcar.backend.service;

import com.streetcar.backend.model.ChatConversation;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * Copies every "conversations" row (a student's opening message to an alum,
 * from before live chat) into chat on every start: a chat conversation
 * between the two, with the snippet as the student's first message, sent when
 * the row was last updated. Each statement adds only what is missing, so a
 * restart copies nothing twice, and a pair who already have a chat
 * conversation keep the one they have. Plain SQL that H2 and PostgreSQL both run.
 */
@Service
public class ChatBackfill {
    static final List<String> STATEMENTS = List.of(
            // One chat conversation per pair (the lowest row id if a pair somehow has two).
            "INSERT INTO chat_conversations (created_at, updated_at, legacy_conversation_id) "
                    + "SELECT c.updated_at, c.updated_at, c.id FROM conversations c "
                    + "WHERE NOT EXISTS (SELECT 1 FROM chat_conversations cc WHERE cc.legacy_conversation_id = c.id) "
                    + "AND c.id = (SELECT MIN(c2.id) FROM conversations c2 "
                    + "WHERE c2.student_id = c.student_id AND c2.alumnus_id = c.alumnus_id) "
                    + "AND NOT EXISTS (SELECT 1 FROM chat_participants a "
                    + "JOIN chat_participants b ON b.conversation_id = a.conversation_id "
                    + "WHERE a.user_id = c.student_id AND b.user_id = c.alumnus_id)",
            "INSERT INTO chat_participants (conversation_id, user_id) "
                    + "SELECT cc.id, c.student_id FROM chat_conversations cc "
                    + "JOIN conversations c ON c.id = cc.legacy_conversation_id "
                    + "WHERE NOT EXISTS (SELECT 1 FROM chat_participants p "
                    + "WHERE p.conversation_id = cc.id AND p.user_id = c.student_id)",
            "INSERT INTO chat_participants (conversation_id, user_id) "
                    + "SELECT cc.id, c.alumnus_id FROM chat_conversations cc "
                    + "JOIN conversations c ON c.id = cc.legacy_conversation_id "
                    + "WHERE NOT EXISTS (SELECT 1 FROM chat_participants p "
                    + "WHERE p.conversation_id = cc.id AND p.user_id = c.alumnus_id)",
            "INSERT INTO chat_messages (conversation_id, sender_id, body, sent_at) "
                    + "SELECT cc.id, c.student_id, c.snippet, c.updated_at FROM chat_conversations cc "
                    + "JOIN conversations c ON c.id = cc.legacy_conversation_id "
                    + "WHERE NOT EXISTS (SELECT 1 FROM chat_messages m WHERE m.conversation_id = cc.id)");

    private final JdbcTemplate jdbc;

    public ChatBackfill(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    /** Runs the copy and returns how many rows it added, 0 once everything is in chat. */
    @Transactional
    public int run() {
        int copied = STATEMENTS.stream().mapToInt(jdbc::update).sum();
        fillPairKeys();
        return copied;
    }

    /**
     * Gives every one to one conversation without a pair_key its key, oldest
     * first. When a pair already has two conversations (from the old race) only
     * the oldest gets the key and the other stays null, so nothing is merged,
     * deleted or fails the start. Not counted in what run returns.
     */
    private void fillPairKeys() {
        Set<String> taken = new HashSet<>(jdbc.queryForList(
                "SELECT pair_key FROM chat_conversations WHERE pair_key IS NOT NULL", String.class));
        List<Map<String, Object>> pairs = jdbc.queryForList(
                "SELECT c.id AS id, MIN(p.user_id) AS low, MAX(p.user_id) AS high FROM chat_conversations c "
                        + "JOIN chat_participants p ON p.conversation_id = c.id WHERE c.pair_key IS NULL "
                        + "GROUP BY c.id HAVING COUNT(*) = 2 ORDER BY c.id");
        for (Map<String, Object> pair : pairs) {
            String key = ChatConversation.pairKey(((Number) pair.get("low")).longValue(),
                    ((Number) pair.get("high")).longValue());
            if (taken.add(key)) {
                jdbc.update("UPDATE chat_conversations SET pair_key = ? WHERE id = ?", key, pair.get("id"));
            }
        }
    }
}
