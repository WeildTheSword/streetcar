package com.streetcar.backend.model;

import java.time.OffsetDateTime;

/** A chat message as one person sees it: mine is true when they sent it. */
public record ChatMessageEntry(long id, long conversationId, long senderId, boolean mine, String body,
                               OffsetDateTime sentAt) {}
