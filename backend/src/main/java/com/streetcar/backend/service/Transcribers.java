package com.streetcar.backend.service;

import java.util.List;

/**
 * Chooses among the transcription services that have a key. Each clip goes to the first service, in the order
 * given (Wispr Flow first), that takes it as it is; with none, the caller converts it to a 16 kHz mono WAV, which
 * every service takes. With no key set at all the result is not configured.
 */
public final class Transcribers implements Transcriber {
    private final List<Transcriber> services;

    private Transcribers(List<Transcriber> services) {
        this.services = services;
    }

    /** The services that have a key, in the order of preference given. */
    public static Transcriber preferred(Transcriber... inOrder) {
        return new Transcribers(List.of(inOrder).stream().filter(Transcriber::configured).toList());
    }

    @Override
    public boolean configured() {
        return !services.isEmpty();
    }

    @Override
    public boolean accepts(AudioClip clip) {
        return services.stream().anyMatch(service -> service.accepts(clip));
    }

    @Override
    public String transcribe(AudioClip clip) {
        if (services.isEmpty()) {
            throw VoiceException.notSetUp();
        }
        return services.stream()
                .filter(service -> service.accepts(clip))
                .findFirst()
                .orElseThrow(VoiceException::unsupportedAudio)
                .transcribe(clip);
    }
}
