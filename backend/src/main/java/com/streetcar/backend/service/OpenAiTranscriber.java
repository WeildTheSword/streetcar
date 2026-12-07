package com.streetcar.backend.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestClientResponseException;
import tools.jackson.core.JacksonException;

import java.time.Duration;
import java.util.EnumSet;
import java.util.Set;

/**
 * OpenAI's speech to text (https://developers.openai.com/api/reference/resources/audio/subresources/transcriptions/methods/create):
 * POST https://api.openai.com/v1/audio/transcriptions, "Authorization: Bearer" the key, multipart form data with
 * the audio as "file" (flac, mp3, mp4, mpeg, mpga, m4a, ogg, wav or webm, at most 25 MB), "model", "language"
 * and "response_format" json, answering {"text": ...}. Raw AAC is not on that list, so it is converted first.
 * Never logs the audio, the transcript or the key.
 */
public class OpenAiTranscriber implements Transcriber {
    private static final Logger LOG = LoggerFactory.getLogger(OpenAiTranscriber.class);
    static final String URL = "https://api.openai.com/v1/audio/transcriptions";
    public static final String DEFAULT_MODEL = "gpt-4o-transcribe";
    private static final Duration CONNECT_TIMEOUT = Duration.ofSeconds(10);
    private static final Duration READ_TIMEOUT = Duration.ofSeconds(120);
    private static final Set<AudioClip.Format> TAKES = EnumSet.of(AudioClip.Format.WAV, AudioClip.Format.M4A,
            AudioClip.Format.WEBM, AudioClip.Format.OGG, AudioClip.Format.MP3, AudioClip.Format.FLAC);

    private final String apiKey;
    private final String model;
    private final String url;
    private final RestClient http;

    public OpenAiTranscriber(String apiKey, String model) {
        this(apiKey, model, URL, READ_TIMEOUT);
    }

    OpenAiTranscriber(String apiKey, String model, String url, Duration readTimeout) {
        this.apiKey = apiKey == null ? "" : apiKey.strip();
        this.model = model == null || model.isBlank() ? DEFAULT_MODEL : model.strip();
        this.url = url;
        this.http = WisprFlowTranscriber.Http.client(CONNECT_TIMEOUT, readTimeout);
    }

    @Override
    public boolean configured() {
        return !apiKey.isEmpty();
    }

    @Override
    public boolean accepts(AudioClip clip) {
        return TAKES.contains(clip.format());
    }

    @Override
    public String transcribe(AudioClip clip) {
        if (!configured()) {
            throw VoiceException.notSetUp();
        }
        try {
            String answer = http.post()
                    .uri(url)
                    .header(HttpHeaders.AUTHORIZATION, "Bearer " + apiKey)
                    .contentType(MediaType.MULTIPART_FORM_DATA)
                    .accept(MediaType.APPLICATION_JSON)
                    .body(form(clip, model))
                    .retrieve()
                    .body(String.class);
            return WisprFlowTranscriber.Http.text(answer);
        } catch (RestClientResponseException error) {
            LOG.warn("OpenAI transcription answered {}", error.getStatusCode().value());
            throw VoiceException.providerFailed();
        } catch (RestClientException | JacksonException error) {
            LOG.warn("OpenAI transcription could not be used: {}", error.getClass().getSimpleName());
            throw VoiceException.providerFailed();
        }
    }

    /** The form: the clip as "file", named by its container so OpenAI reads it right, then the options. */
    static MultiValueMap<String, Object> form(AudioClip clip, String model) {
        HttpHeaders file = new HttpHeaders();
        file.setContentType(MediaType.parseMediaType(clip.format().mediaType()));
        file.setContentDisposition(ContentDisposition.formData()
                .name("file")
                .filename("speech." + clip.format().extension())
                .build());
        MultiValueMap<String, Object> form = new LinkedMultiValueMap<>();
        form.add("file", new HttpEntity<>(new ByteArrayResource(clip.bytes()), file));
        form.add("model", model);
        form.add("language", "en");
        form.add("response_format", "json");
        return form;
    }

    String model() {
        return model;
    }
}
