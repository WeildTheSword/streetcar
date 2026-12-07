package com.streetcar.backend.service;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.util.MultiValueMap;

import java.io.IOException;
import java.time.Duration;

import static org.junit.jupiter.api.Assertions.assertArrayEquals;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

/** The OpenAI transcription request, built and sent to a local server: nothing here calls OpenAI. */
class OpenAiTranscriberTest {
    private TranscriberServer server;
    private OpenAiTranscriber openAi;

    @BeforeEach
    void start() throws IOException {
        server = new TranscriberServer();
        openAi = new OpenAiTranscriber("test-openai-key", "gpt-4o-transcribe",
                server.url("/v1/audio/transcriptions"), Duration.ofSeconds(2));
    }

    @AfterEach
    void stop() {
        server.close();
    }

    @Test
    void theFormHasTheFileNamedByItsContainerAndTheDocumentedFields() {
        // Arrange
        AudioClip clip = AudioClip.of(TestAudio.m4a());

        // Act
        MultiValueMap<String, Object> form = OpenAiTranscriber.form(clip, "gpt-4o-transcribe");

        // Assert
        HttpEntity<?> file = (HttpEntity<?>) form.getFirst("file");
        assertArrayEquals(clip.bytes(), ((ByteArrayResource) file.getBody()).getByteArray());
        String disposition = file.getHeaders().getFirst(HttpHeaders.CONTENT_DISPOSITION);
        assertTrue(disposition.contains("name=\"file\""), disposition);
        assertTrue(disposition.contains("filename=\"speech.m4a\""), disposition);
        assertEquals("audio/mp4", file.getHeaders().getContentType().toString());
        assertEquals("gpt-4o-transcribe", form.getFirst("model"));
        assertEquals("en", form.getFirst("language"));
        assertEquals("json", form.getFirst("response_format"));
    }

    @Test
    void theRealEndpointIsTheDocumentedOne() {
        // Act and Assert
        assertEquals("https://api.openai.com/v1/audio/transcriptions", OpenAiTranscriber.URL);
    }

    @Test
    void aTranscriptionPostsMultipartWithTheBearerKeyAndReturnsTheText() {
        // Arrange
        server.answer(200, "{\"text\":\"I froze in my mock interview.\",\"usage\":{}}");

        // Act
        String text = openAi.transcribe(AudioClip.of(TestAudio.wav16k()));

        // Assert
        assertEquals("I froze in my mock interview.", text);
        assertEquals("/v1/audio/transcriptions", server.seen.path());
        assertEquals("Bearer test-openai-key", server.seen.authorization());
        assertTrue(server.seen.contentType().startsWith("multipart/form-data;"), server.seen.contentType());
        String body = server.seen.text();
        assertTrue(body.contains("name=\"file\"; filename=\"speech.wav\""), body);
        assertTrue(body.contains("name=\"model\""), body);
        assertTrue(body.contains("gpt-4o-transcribe"), body);
        assertTrue(body.contains("name=\"response_format\""), body);
    }

    @Test
    void anErrorStatusIsAProviderFailureCarryingNothingFromIt() {
        // Arrange
        server.answer(401, "{\"error\":{\"message\":\"Incorrect API key provided: test-ope***\"}}");

        // Act
        VoiceException failed = assertThrows(VoiceException.class,
                () -> openAi.transcribe(AudioClip.of(TestAudio.wav16k())));

        // Assert
        assertEquals(VoiceException.Kind.PROVIDER_FAILED, failed.kind());
        assertFalse(failed.getMessage().contains("key"));
    }

    @Test
    void anUnreachableServiceIsAProviderFailure() {
        // Arrange
        OpenAiTranscriber nowhere = new OpenAiTranscriber("k", null, "http://localhost:1/v1", Duration.ofMillis(200));

        // Act and Assert
        assertEquals(VoiceException.Kind.PROVIDER_FAILED,
                assertThrows(VoiceException.class, () -> nowhere.transcribe(AudioClip.of(TestAudio.wav16k()))).kind());
    }

    @Test
    void itTakesWhatOpenAiListsButNotRawAac() {
        // Act and Assert
        assertTrue(openAi.accepts(AudioClip.of(TestAudio.m4a())));
        assertTrue(openAi.accepts(AudioClip.of(TestAudio.wav(44100, 2, 16, 10))));
        assertFalse(openAi.accepts(AudioClip.of(TestAudio.aac())));
    }

    @Test
    void theModelDefaultsAndTheKeyIsRequired() {
        // Arrange
        OpenAiTranscriber unset = new OpenAiTranscriber("", " ");

        // Act and Assert
        assertEquals(OpenAiTranscriber.DEFAULT_MODEL, unset.model());
        assertEquals("gpt-4o-transcribe", OpenAiTranscriber.DEFAULT_MODEL);
        assertFalse(unset.configured());
        assertFalse(new OpenAiTranscriber(null, null).configured());
        assertEquals(VoiceException.Kind.NOT_SET_UP,
                assertThrows(VoiceException.class, () -> unset.transcribe(AudioClip.of(TestAudio.wav16k()))).kind());
    }
}
