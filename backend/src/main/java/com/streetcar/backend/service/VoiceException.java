package com.streetcar.backend.service;

/**
 * A recording that could not be turned into concerns. The kind decides the status the API answers with; the
 * message is shown to the student as it is, so it carries nothing from the audio, the transcript or a provider.
 */
public class VoiceException extends RuntimeException {
    public enum Kind { NOT_SET_UP, UNREADABLE_AUDIO, UNSUPPORTED_AUDIO, TOO_LARGE, NOTHING_SAID, PROVIDER_FAILED }

    private final Kind kind;

    private VoiceException(Kind kind, String message) {
        super(message);
        this.kind = kind;
    }

    public Kind kind() {
        return kind;
    }

    /** No transcription service or no Claude key is set. Sent as 503. */
    public static VoiceException notSetUp() {
        return new VoiceException(Kind.NOT_SET_UP, "Talking it through is not set up on this server.");
    }

    /** The upload was empty, or is not audio this server recognises. Sent as 400. */
    public static VoiceException unreadableAudio() {
        return new VoiceException(Kind.UNREADABLE_AUDIO, "We could not read that recording. Please record it again.");
    }

    /** Audio the configured service cannot take, with no way here to convert it. Sent as 415. */
    public static VoiceException unsupportedAudio() {
        return new VoiceException(Kind.UNSUPPORTED_AUDIO,
                "This server cannot take that kind of recording. Please type your concerns instead.");
    }

    /** Over the 10 MB limit. Sent as 413. */
    public static VoiceException tooLarge() {
        return new VoiceException(Kind.TOO_LARGE, "That recording is too long. Keep it under five minutes.");
    }

    /** Nothing was said, or nothing in it was a concern. Sent as 422. */
    public static VoiceException nothingSaid() {
        return new VoiceException(Kind.NOTHING_SAID,
                "We did not catch any concerns in that recording. Try again, or type them out.");
    }

    /** The transcription service or Claude failed, timed out or could not be reached. Sent as 502. */
    public static VoiceException providerFailed() {
        return new VoiceException(Kind.PROVIDER_FAILED,
                "We could not listen to that recording just now. Please try again in a moment.");
    }
}
