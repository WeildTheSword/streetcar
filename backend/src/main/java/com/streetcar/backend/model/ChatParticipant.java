package com.streetcar.backend.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.IdClass;
import jakarta.persistence.Table;

import java.io.Serializable;

/**
 * A row of "chat_participants": one person in one chat conversation, and the
 * newest message they have read there (null until they read one). The read
 * marker moves through ChatParticipantRepository.markRead.
 */
@Entity
@Table(name = "chat_participants")
@IdClass(ChatParticipant.Key.class)
public class ChatParticipant {
    @Id
    @Column(name = "conversation_id")
    private Long conversationId;

    @Id
    @Column(name = "user_id")
    private Long userId;

    @Column(name = "last_read_message_id")
    private Long lastReadMessageId;

    /** For Hibernate only. */
    protected ChatParticipant() {}

    public ChatParticipant(Long conversationId, Long userId) {
        this.conversationId = conversationId;
        this.userId = userId;
    }

    public Long getConversationId() { return conversationId; }
    public Long getUserId() { return userId; }
    public Long getLastReadMessageId() { return lastReadMessageId; }

    /** The composite key: the conversation and the person. */
    public record Key(Long conversationId, Long userId) implements Serializable {
        /** For Hibernate only. */
        public Key() {
            this(null, null);
        }
    }
}
