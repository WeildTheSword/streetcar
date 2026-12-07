package com.streetcar.backend.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.OffsetDateTime;

/** A row of "chat_messages": one message one person sent in a chat conversation. The API returns {@link ChatMessageEntry}. */
@Entity
@Table(name = "chat_messages")
public class ChatMessage {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "conversation_id", nullable = false)
    private Long conversationId;

    @Column(name = "sender_id", nullable = false)
    private Long senderId;

    @Column(nullable = false)
    private String body;

    @Column(name = "sent_at", nullable = false)
    private OffsetDateTime sentAt;

    /** For Hibernate only. */
    protected ChatMessage() {}

    public ChatMessage(Long conversationId, Long senderId, String body, OffsetDateTime sentAt) {
        this.conversationId = conversationId;
        this.senderId = senderId;
        this.body = body;
        this.sentAt = sentAt;
    }

    public Long getId() { return id; }
    public Long getConversationId() { return conversationId; }
    public Long getSenderId() { return senderId; }
    public String getBody() { return body; }
    public OffsetDateTime getSentAt() { return sentAt; }

    /** How the user with this id sees the message: mine is whether they sent it. */
    public ChatMessageEntry viewedBy(long userId) {
        return new ChatMessageEntry(id, conversationId, senderId, senderId == userId, body, sentAt);
    }
}
