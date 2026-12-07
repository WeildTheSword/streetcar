package com.streetcar.backend.model;

/** Whether this server can turn a recording into concerns: a transcription service and Claude are both set up. */
public record VoiceAvailability(boolean available) {}
