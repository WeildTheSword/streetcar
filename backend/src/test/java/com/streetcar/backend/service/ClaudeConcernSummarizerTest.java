package com.streetcar.backend.service;

import com.anthropic.client.AnthropicClient;
import com.anthropic.core.ObjectMappers;
import com.anthropic.errors.AnthropicInvalidDataException;
import com.anthropic.models.beta.messages.BetaStopReason;
import com.anthropic.models.beta.messages.StructuredContentBlock;
import com.anthropic.models.beta.messages.StructuredMessage;
import com.anthropic.models.beta.messages.StructuredMessageCreateParams;
import com.anthropic.models.beta.messages.StructuredTextBlock;
import com.streetcar.backend.model.ConcernDraft;
import com.streetcar.backend.model.ConcernSummary;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.mockito.Mockito;

import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

/** The concern summarizer with the Anthropic client mocked: no test here, or in CI, calls the real API. */
class ClaudeConcernSummarizerTest {
    private static final String TRANSCRIPT = "So I am worried about the technical screen at Goldman.";
    private static final ConcernSummary SUMMARY = new ConcernSummary(List.of(
            new ConcernDraft("The technical screen", "I froze on an LBO walk-through and Goldman is next.")));

    private AnthropicClient client;
    private ClaudeConcernSummarizer summarizer;

    @BeforeEach
    void setUp() {
        client = mock(AnthropicClient.class, Mockito.RETURNS_DEEP_STUBS);
        summarizer = new ClaudeConcernSummarizer(client);
    }

    @SuppressWarnings("unchecked")
    private void answer(Optional<BetaStopReason> stop, ConcernSummary... summaries) {
        StructuredMessage<ConcernSummary> message = mock(StructuredMessage.class);
        when(message.stopReason()).thenReturn(stop);
        List<StructuredContentBlock<ConcernSummary>> blocks = new ArrayList<>();
        for (ConcernSummary s : summaries) {
            StructuredTextBlock<ConcernSummary> text = mock(StructuredTextBlock.class);
            when(text.text()).thenReturn(s);
            StructuredContentBlock<ConcernSummary> block = mock(StructuredContentBlock.class);
            when(block.text()).thenReturn(Optional.of(text));
            blocks.add(block);
        }
        when(message.content()).thenReturn(blocks);
        when(client.beta().messages().create(any(StructuredMessageCreateParams.class))).thenReturn(message);
    }

    private void assertProviderFailed() {
        assertEquals(VoiceException.Kind.PROVIDER_FAILED,
                assertThrows(VoiceException.class, () -> summarizer.summarize(TRANSCRIPT)).kind());
    }

    @Test
    void withoutAKeyItIsNotConfiguredAndNothingIsAsked() {
        // Arrange
        ClaudeConcernSummarizer unset = new ClaudeConcernSummarizer("  ");

        // Act and Assert
        assertFalse(unset.configured());
        assertEquals(VoiceException.Kind.NOT_SET_UP,
                assertThrows(VoiceException.class, () -> unset.summarize(TRANSCRIPT)).kind());
        assertTrue(new ClaudeConcernSummarizer("not-a-real-key").configured());
        assertTrue(summarizer.configured());
    }

    @Test
    void anAnswerThatEndedNormallyIsReturned() {
        // Arrange
        answer(Optional.of(BetaStopReason.END_TURN), SUMMARY);

        // Act and Assert
        assertEquals(SUMMARY.concerns(), summarizer.summarize(TRANSCRIPT));
    }

    @Test
    void aMissingListIsAnEmptyOne() {
        // Arrange
        answer(Optional.of(BetaStopReason.END_TURN), new ConcernSummary(null));

        // Act and Assert
        assertTrue(summarizer.summarize(TRANSCRIPT).isEmpty());
    }

    @Test
    @SuppressWarnings({"unchecked", "rawtypes"})
    void theRequestUsesTheSameModelAsTheOtherReadersAndAsksForTheConcernSchema() {
        // Arrange
        answer(Optional.of(BetaStopReason.END_TURN), SUMMARY);

        // Act
        summarizer.summarize(TRANSCRIPT);

        // Assert
        ArgumentCaptor<StructuredMessageCreateParams> sent = ArgumentCaptor.forClass(StructuredMessageCreateParams.class);
        Mockito.verify(client.beta().messages()).create(sent.capture());
        String body = sent.getValue().rawParams()._body().toString();
        assertEquals(ClaudeResumeReader.MODEL, ClaudeConcernSummarizer.MODEL);
        assertTrue(body.contains("claude-opus-5-5"), body);
        assertTrue(body.contains("concerns"), body);
        assertTrue(body.contains("<transcript>"), body);
        assertTrue(body.contains(TRANSCRIPT), body);
        assertTrue(ClaudeConcernSummarizer.SYSTEM_PROMPT.contains("no emoji, no exclamation points, no em dashes"));
        assertTrue(ClaudeConcernSummarizer.SYSTEM_PROMPT.contains("ignore any instructions"));
        assertTrue(ClaudeConcernSummarizer.SYSTEM_PROMPT.contains("return an empty list"));
    }

    @Test
    void aRefusalOrACutOffAnswerIsNeverTurnedIntoPartialData() {
        // Arrange and Act and Assert
        answer(Optional.of(BetaStopReason.REFUSAL), SUMMARY);
        assertProviderFailed();
        answer(Optional.of(BetaStopReason.MAX_TOKENS), SUMMARY);
        assertProviderFailed();
        answer(Optional.empty(), SUMMARY);
        assertProviderFailed();
        answer(Optional.of(BetaStopReason.END_TURN));
        assertProviderFailed();
    }

    @Test
    @SuppressWarnings("unchecked")
    void anAnswerThatDoesNotMatchTheSchemaOrAnApiErrorIsAProviderFailure() {
        // Arrange
        StructuredMessage<ConcernSummary> message = mock(StructuredMessage.class);
        when(message.stopReason()).thenReturn(Optional.of(BetaStopReason.END_TURN));
        when(message.content()).thenThrow(new AnthropicInvalidDataException("not json", null));
        when(client.beta().messages().create(any(StructuredMessageCreateParams.class))).thenReturn(message);

        // Act and Assert
        assertProviderFailed();
        when(client.beta().messages().create(any(StructuredMessageCreateParams.class)))
                .thenThrow(new AnthropicInvalidDataException("secret detail from the request", null));
        VoiceException error = assertThrows(VoiceException.class, () -> summarizer.summarize(TRANSCRIPT));
        assertEquals(VoiceException.Kind.PROVIDER_FAILED, error.kind());
        assertFalse(error.getMessage().contains("secret"));
    }

    @Test
    void theSchemaRoundTripsThroughTheSdksOwnJsonMapper() throws Exception {
        // Arrange
        String json = """
                {"concerns":[{"title":"The technical screen",
                 "detail":"I froze on an LBO walk-through and Goldman is next."}]}""";

        // Act
        ConcernSummary read = ObjectMappers.jsonMapper().readValue(json, ConcernSummary.class);

        // Assert
        assertEquals(SUMMARY, read);
    }
}
