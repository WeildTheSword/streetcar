package com.streetcar.backend.service;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/** Choosing the transcription service from the keys that are set. */
class TranscribersTest {
    private static final AudioClip WAV = AudioClip.of(TestAudio.wav16k());
    private static final AudioClip M4A = AudioClip.of(TestAudio.m4a());

    private static Transcriber service(boolean configured, boolean takesM4a, String says) {
        Transcriber service = mock(Transcriber.class);
        when(service.configured()).thenReturn(configured);
        when(service.accepts(WAV)).thenReturn(true);
        when(service.accepts(M4A)).thenReturn(takesM4a);
        when(service.transcribe(any())).thenReturn(says);
        return service;
    }

    @Test
    void withNoKeySetNothingIsConfiguredAndTranscribingIsNotSetUp() {
        // Arrange
        Transcriber none = Transcribers.preferred(service(false, true, "a"), service(false, true, "b"));

        // Act and Assert
        assertFalse(none.configured());
        assertFalse(none.accepts(WAV));
        assertEquals(VoiceException.Kind.NOT_SET_UP,
                assertThrows(VoiceException.class, () -> none.transcribe(WAV)).kind());
    }

    @Test
    void wisprIsPreferredForWhatItTakes() {
        // Arrange
        Transcriber wispr = service(true, false, "from wispr");
        Transcriber openAi = service(true, true, "from openai");
        Transcriber chosen = Transcribers.preferred(wispr, openAi);

        // Act
        String text = chosen.transcribe(WAV);

        // Assert
        assertTrue(chosen.configured());
        assertEquals("from wispr", text);
        verify(openAi, never()).transcribe(any());
    }

    @Test
    void whatWisprCannotTakeGoesToOpenAiWhenItsKeyIsSet() {
        // Arrange
        Transcriber chosen = Transcribers.preferred(service(true, false, "from wispr"), service(true, true, "from openai"));

        // Act and Assert
        assertTrue(chosen.accepts(M4A));
        assertEquals("from openai", chosen.transcribe(M4A));
    }

    @Test
    void withOnlyWisprAnM4aIsNotTakenAsItIs() {
        // Arrange
        Transcriber chosen = Transcribers.preferred(service(true, false, "from wispr"), service(false, true, "x"));

        // Act and Assert
        assertFalse(chosen.accepts(M4A));
        assertEquals(VoiceException.Kind.UNSUPPORTED_AUDIO,
                assertThrows(VoiceException.class, () -> chosen.transcribe(M4A)).kind());
    }
}
