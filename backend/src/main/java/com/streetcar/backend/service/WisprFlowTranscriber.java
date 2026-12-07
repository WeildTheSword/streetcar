package com.streetcar.backend.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestClientResponseException;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;
import tools.jackson.databind.node.ObjectNode;

import java.net.http.HttpClient;
import java.time.Duration;
import java.util.Base64;

/**
 * Wispr Flow's REST transcription with API key auth (https://api-docs.wisprflow.ai/rest_api_transcribe.md):
 * POST https://platform-api.wisprflow.ai/api/v1/dash/api, "Authorization: Bearer" the key, a JSON body whose
 * "audio" is a base64 16 kHz 16-bit PCM WAV (at most 25 MB or six minutes), answering {"text": ...}. Its API is
 * by approval only: a key works once Wispr has approved the organisation. Takes only 16 kHz mono WAV; anything
 * else is converted first or sent to another service. Never logs the audio, the transcript or the key.
 */
public class WisprFlowTranscriber implements Transcriber {
    private static final Logger LOG = LoggerFactory.getLogger(WisprFlowTranscriber.class);
    static final String URL = "https://platform-api.wisprflow.ai/api/v1/dash/api";
    private static final Duration CONNECT_TIMEOUT = Duration.ofSeconds(10);
    private static final Duration READ_TIMEOUT = Duration.ofSeconds(90);
    private static final JsonMapper JSON = new JsonMapper();

    private final String apiKey;
    private final String url;
    private final RestClient http;

    public WisprFlowTranscriber(String apiKey) {
        this(apiKey, URL, READ_TIMEOUT);
    }

    WisprFlowTranscriber(String apiKey, String url, Duration readTimeout) {
        this.apiKey = apiKey == null ? "" : apiKey.strip();
        this.url = url;
        this.http = Http.client(CONNECT_TIMEOUT, readTimeout);
    }

    @Override
    public boolean configured() {
        return !apiKey.isEmpty();
    }

    @Override
    public boolean accepts(AudioClip clip) {
        return clip.isPcm16kMono();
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
                    .contentType(MediaType.APPLICATION_JSON)
                    .accept(MediaType.APPLICATION_JSON)
                    .body(body(clip.bytes()))
                    .retrieve()
                    .body(String.class);
            return Http.text(answer);
        } catch (RestClientResponseException error) {
            LOG.warn("Wispr Flow answered {}", error.getStatusCode().value());
            throw VoiceException.providerFailed();
        } catch (RestClientException | JacksonException error) {
            LOG.warn("Wispr Flow could not be used: {}", error.getClass().getSimpleName());
            throw VoiceException.providerFailed();
        }
    }

    /** The request body: the WAV in base64, English, and the "other" app context with nothing around the cursor. */
    static String body(byte[] wav) {
        ObjectNode body = JSON.createObjectNode();
        body.put("audio", Base64.getEncoder().encodeToString(wav));
        body.putArray("language").add("en");
        ObjectNode context = body.putObject("context");
        context.putObject("app").put("type", "other");
        context.putArray("dictionary_context").add("Tulane").add("Freeman");
        ObjectNode textbox = context.putObject("textbox_contents");
        textbox.put("before_text", "");
        textbox.put("selected_text", "");
        textbox.put("after_text", "");
        return JSON.writeValueAsString(body);
    }

    /** The HTTP client both transcribers use, and reading the "text" both answer with. */
    static final class Http {
        private Http() {}

        static RestClient client(Duration connectTimeout, Duration readTimeout) {
            JdkClientHttpRequestFactory requests = new JdkClientHttpRequestFactory(HttpClient.newBuilder()
                    .version(HttpClient.Version.HTTP_1_1)
                    .connectTimeout(connectTimeout)
                    .build());
            requests.setReadTimeout(readTimeout);
            return RestClient.builder().requestFactory(requests).build();
        }

        /** The "text" of a JSON answer, blank when there is none. */
        static String text(String answer) {
            if (answer == null || answer.isBlank()) {
                return "";
            }
            JsonNode text = JSON.readTree(answer).get("text");
            return text == null || text.isNull() ? "" : text.asString().strip();
        }
    }
}
