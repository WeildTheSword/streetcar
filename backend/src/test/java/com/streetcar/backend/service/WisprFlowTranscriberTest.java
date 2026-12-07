package com.streetcar.backend.service;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import java.io.IOException;
import java.time.Duration;
import java.util.Base64;

import static org.junit.jupiter.api.Assertions.assertArrayEquals;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

/** The Wispr Flow request, built and sent to a local server: nothing here calls Wispr Flow. */
class WisprFlowTranscriberTest {
    private static final JsonMapper JSON = new JsonMapper();
    private static final byte[] WAV = TestAudio.wav16k();

    private TranscriberServer server;
    private WisprFlowTranscriber wispr;

    @BeforeEach
    void start() throws IOException {
        server = new TranscriberServer();
        wispr = new WisprFlowTranscriber(" test-wispr-key ", server.url("/api/v1/dash/api"), Duration.ofSeconds(2));
    }

    @AfterEach
    void stop() {
        server.close();
    }

    @Test
    void theBodyIsTheBase64WavInEnglishWithTheDocumentedContext() {
        // Act
        JsonNode body = JSON.readTree(WisprFlowTranscriber.body(WAV));

        // Assert
        assertArrayEquals(WAV, Base64.getDecoder().decode(body.get("audio").asString()));
        assertEquals("en", body.get("language").get(0).asString());
        assertEquals(1, body.get("language").size());
        assertEquals("other", body.get("context").get("app").get("type").asString());
        assertTrue(body.get("context").get("dictionary_context").isArray());
        assertEquals("", body.get("context").get("textbox_contents").get("before_text").asString());
        assertFalse(body.has("properties"));
    }

    @Test
    void theRealEndpointIsTheDocumentedOne() {
        // Act and Assert
        assertEquals("https://platform-api.wisprflow.ai/api/v1/dash/api", WisprFlowTranscriber.URL);
    }

    @Test
    void aTranscriptionPostsJsonWithTheBearerKeyAndReturnsTheText() {
        // Arrange
        server.answer(200, "{\"id\":\"x\",\"text\":\"  I am worried about rent  \",\"detected_language\":\"en\"}");

        // Act
        String text = wispr.transcribe(AudioClip.of(WAV));

        // Assert
        assertEquals("I am worried about rent", text);
        assertEquals("POST", server.seen.method());
        assertEquals("/api/v1/dash/api", server.seen.path());
        assertEquals("Bearer test-wispr-key", server.seen.authorization());
        assertTrue(server.seen.contentType().startsWith("application/json"));
        assertEquals(Base64.getEncoder().encodeToString(WAV), JSON.readTree(server.seen.text()).get("audio").asString());
    }

    @Test
    void anAnswerWithNoTextIsBlank() {
        // Arrange
        server.answer(200, "{\"id\":\"x\"}");

        // Act and Assert
        assertEquals("", wispr.transcribe(AudioClip.of(WAV)));
    }

    @Test
    void anErrorStatusOrABrokenAnswerIsAProviderFailure() {
        // Arrange and Act and Assert
        server.answer(500, "{\"detail\":\"Error running inference\"}");
        VoiceException failed = assertThrows(VoiceException.class, () -> wispr.transcribe(AudioClip.of(WAV)));
        assertEquals(VoiceException.Kind.PROVIDER_FAILED, failed.kind());
        assertFalse(failed.getMessage().contains("inference"));
        server.answer(200, "not json");
        assertEquals(VoiceException.Kind.PROVIDER_FAILED,
                assertThrows(VoiceException.class, () -> wispr.transcribe(AudioClip.of(WAV))).kind());
    }

    @Test
    void aSlowAnswerTimesOutAsAProviderFailure() {
        // Arrange
        server.delay(Duration.ofMillis(1500));
        WisprFlowTranscriber impatient = new WisprFlowTranscriber("k", server.url("/api"), Duration.ofMillis(200));

        // Act and Assert
        assertEquals(VoiceException.Kind.PROVIDER_FAILED,
                assertThrows(VoiceException.class, () -> impatient.transcribe(AudioClip.of(WAV))).kind());
    }

    @Test
    void itTakesOnly16kMonoWavAndNeedsAKey() {
        // Arrange
        WisprFlowTranscriber unset = new WisprFlowTranscriber("  ");

        // Act and Assert
        assertTrue(wispr.configured());
        assertTrue(wispr.accepts(AudioClip.of(WAV)));
        assertFalse(wispr.accepts(AudioClip.of(TestAudio.m4a())));
        assertFalse(wispr.accepts(AudioClip.of(TestAudio.wav(44100, 1, 16, 10))));
        assertFalse(unset.configured());
        assertFalse(new WisprFlowTranscriber(null).configured());
        assertEquals(VoiceException.Kind.NOT_SET_UP,
                assertThrows(VoiceException.class, () -> unset.transcribe(AudioClip.of(WAV))).kind());
    }
}
