package com.streetcar.backend.service;

import com.streetcar.backend.model.ConcernDraft;

import java.util.List;

/** Turns what a student said into the concerns in it (Strategy, so the summarizer can be swapped). */
public interface ConcernSummarizer {

    /** Whether a key is set, so a summary can be asked for at all. */
    boolean configured();

    /**
     * The concerns in the transcript, in the student's own voice; empty when it raises none. Never partial data.
     *
     * @throws VoiceException not set up without a key, provider failed when Claude refuses, runs out or fails
     */
    List<ConcernDraft> summarize(String transcript);
}
