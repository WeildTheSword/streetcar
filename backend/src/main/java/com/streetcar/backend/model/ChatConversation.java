package com.streetcar.backend.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.OffsetDateTime;

/**
 * A row of "chat_conversations": a live chat thread. Its people are
 * {@link ChatParticipant} rows and its messages {@link ChatMessage} rows.
 * updatedAt moves on with every message, through ChatConversationRepository.touch.
 */
@Entity
@Table(name = "chat_conversations")
public class ChatConversation {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "created_at", nullable = false)
    private OffsetDateTime createdAt;

    @Column(name = "updated_at", nullable = false)
    private OffsetDateTime updatedAt;

    /** The "conversations" row this thread was opened from, or null. */
    @Column(name = "legacy_conversation_id")
    private Long legacyConversationId;

    /** "lowerUserId:higherUserId" of a one to one chat, unique; null for any other. */
    @Column(name = "pair_key", length = 41)
    private String pairKey;

    /** For Hibernate only. */
    protected ChatConversation() {}

    public ChatConversation(OffsetDateTime createdAt, Long legacyConversationId) {
        this.createdAt = createdAt;
        this.updatedAt = createdAt;
        this.legacyConversationId = legacyConversationId;
    }

    public ChatConversation(OffsetDateTime createdAt, Long legacyConversationId, String pairKey) {
        this(createdAt, legacyConversationId);
        this.pairKey = pairKey;
    }

    /** The same key whichever order the two people are given in. */
    public static String pairKey(long one, long other) {
        return Math.min(one, other) + ":" + Math.max(one, other);
    }

    public Long getId() { return id; }
    public OffsetDateTime getCreatedAt() { return createdAt; }
    public OffsetDateTime getUpdatedAt() { return updatedAt; }
    public Long getLegacyConversationId() { return legacyConversationId; }
    public String getPairKey() { return pairKey; }
}
