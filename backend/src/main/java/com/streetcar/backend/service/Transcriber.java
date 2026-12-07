package com.streetcar.backend.service;

/**
 * Turns recorded speech into text (Strategy, so the service behind it can be swapped): Wispr Flow or OpenAI,
 * whichever {@link Transcribers#preferred} picks from the keys that are set. Nothing behind this interface logs
 * or keeps the audio, the transcript or a key.
 */
public interface Transcriber {

    /** Whether a key is set, so a call can be made at all. */
    boolean configured();

    /** Whether this service takes the clip as it is, without converting it first. */
    boolean accepts(AudioClip clip);

    /**
     * The words heard in the clip, possibly blank when nothing was said.
     *
     * @throws VoiceException not set up when no key is set, or provider failed when the call fails or times out
     */
    String transcribe(AudioClip clip);
}
