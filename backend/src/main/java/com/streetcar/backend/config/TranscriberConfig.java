package com.streetcar.backend.config;

import com.streetcar.backend.service.OpenAiTranscriber;
import com.streetcar.backend.service.Transcriber;
import com.streetcar.backend.service.Transcribers;
import com.streetcar.backend.service.WisprFlowTranscriber;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * The transcription service behind talking concerns through (SCRUM-201), chosen by which keys are set:
 * Wispr Flow (WISPR_FLOW_API_KEY) first, then OpenAI (OPENAI_API_KEY). With neither, voice is reported as
 * not available and the app still starts.
 */
@Configuration
public class TranscriberConfig {

    @Bean
    public Transcriber transcriber(@Value("${wispr.api-key:}") String wisprKey,
                                   @Value("${openai.api-key:}") String openAiKey,
                                   @Value("${openai.transcribe-model:" + OpenAiTranscriber.DEFAULT_MODEL + "}") String model) {
        return Transcribers.preferred(new WisprFlowTranscriber(wisprKey), new OpenAiTranscriber(openAiKey, model));
    }
}
