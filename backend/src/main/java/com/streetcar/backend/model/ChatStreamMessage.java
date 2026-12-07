package com.streetcar.backend.model;

/** The data of a "message" event on the chat stream: a new message, seen by the person the stream is for. */
public record ChatStreamMessage(long conversationId, ChatMessageEntry message) {}
