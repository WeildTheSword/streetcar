package com.streetcar.backend.model;

import java.time.OffsetDateTime;

/** One conversation in a person's chat list: the other person, the newest message (null if none) and how many they have not read. */
public record ChatSummary(long id, ChatPerson other, ChatMessageEntry lastMessage, long unreadCount,
                          OffsetDateTime updatedAt) {}
