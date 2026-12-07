package com.streetcar.backend.model;

/** The data of a "read" event on the chat stream: this person has read everything in this conversation. */
public record ChatStreamRead(long conversationId, long userId) {}
