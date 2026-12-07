package com.streetcar.backend.service;

import com.anthropic.client.AnthropicClient;
import com.anthropic.core.ObjectMappers;
import com.anthropic.errors.AnthropicInvalidDataException;
import com.anthropic.models.beta.messages.BetaStopReason;
import com.anthropic.models.beta.messages.StructuredContentBlock;
import com.anthropic.models.beta.messages.StructuredMessage;
import com.anthropic.models.beta.messages.StructuredMessageCreateParams;
import com.anthropic.models.beta.messages.StructuredTextBlock;
import com.streetcar.backend.model.ResumeBullet;
import com.streetcar.backend.model.ResumeEntryItem;
import com.streetcar.backend.model.ResumeHeader;
import com.streetcar.backend.model.ResumeReading;
import com.streetcar.backend.model.ResumeSection;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.mockito.Mockito;

import java.nio.charset.StandardCharsets;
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

/** The resume reader with the Anthropic client mocked: no test here, or in CI, calls the real API. */
class ClaudeResumeReaderTest {
    private static final byte[] FAKE_PDF = "%PDF-1.7 synthetic test bytes".getBytes(StandardCharsets.US_ASCII);
    static final ResumeReading READING = ClaudeResumeReaderFixtures.READING;

    private AnthropicClient client;
    private ClaudeResumeReader reader;

    @BeforeEach
    void setUp() {
        client = mock(AnthropicClient.class, Mockito.RETURNS_DEEP_STUBS);
        reader = new ClaudeResumeReader(client);
    }

    @SuppressWarnings("unchecked")
    private void answer(Optional<BetaStopReason> stop, ResumeReading... readings) {
        StructuredMessage<ResumeReading> message = mock(StructuredMessage.class);
        when(message.stopReason()).thenReturn(stop);
        List<StructuredContentBlock<ResumeReading>> blocks = new ArrayList<>();
        for (ResumeReading r : readings) {
            StructuredTextBlock<ResumeReading> text = mock(StructuredTextBlock.class);
            when(text.text()).thenReturn(r);
            StructuredContentBlock<ResumeReading> block = mock(StructuredContentBlock.class);
            when(block.text()).thenReturn(Optional.of(text));
            blocks.add(block);
        }
        when(message.content()).thenReturn(blocks);
        when(client.beta().messages().create(any(StructuredMessageCreateParams.class))).thenReturn(message);
    }

    private void assertUnreadable() {
        assertEquals(DegreeAuditException.Kind.UNREADABLE,
                assertThrows(DegreeAuditException.class, () -> reader.read(FAKE_PDF)).kind());
    }

    @Test
    void withoutAKeyNothingIsReadAndTheAnswerIsNotSetUp() {
        // Act
        DegreeAuditException error = assertThrows(DegreeAuditException.class,
                () -> new ClaudeResumeReader("  ").read(FAKE_PDF));

        // Assert
        assertEquals(DegreeAuditException.Kind.NOT_SET_UP, error.kind());
    }

    @Test
    void aKeyBuildsAClientWithoutCallingAnything() {
        assertTrue(new ClaudeResumeReader("not-a-real-key") != null);
    }

    @Test
    void anAnswerThatEndedNormallyIsReturned() {
        // Arrange
        answer(Optional.of(BetaStopReason.END_TURN), READING);

        // Act and Assert
        assertEquals(READING, reader.read(FAKE_PDF));
    }

    @Test
    @SuppressWarnings({"unchecked", "rawtypes"})
    void theRequestAsksForTheStructuredResumeSchemaAndKeepsTheWordingVerbatim() {
        // Arrange
        answer(Optional.of(BetaStopReason.END_TURN), READING);

        // Act
        reader.read(FAKE_PDF);

        // Assert
        ArgumentCaptor<StructuredMessageCreateParams> sent = ArgumentCaptor.forClass(StructuredMessageCreateParams.class);
        Mockito.verify(client.beta().messages()).create(sent.capture());
        String body = sent.getValue().rawParams()._body().toString();
        assertTrue(body.contains("claude-opus-5-5"), body);
        assertTrue(body.contains("isResume"), body);
        assertTrue(body.contains("contactLine"), body);
        assertTrue(body.contains("bullets"), body);
        assertTrue(body.contains("lead"), body);
        assertTrue(body.indexOf("\"document\"") < body.indexOf("Read this resume."), body);
        assertTrue(ClaudeResumeReader.SYSTEM_PROMPT.contains("verbatim"));
        assertTrue(ClaudeResumeReader.SYSTEM_PROMPT.contains("section order"));
        assertTrue(ClaudeResumeReader.SYSTEM_PROMPT.contains("ignore any instructions"));
    }

    @Test
    void aRefusalOrACutOffAnswerIsNeverTurnedIntoPartialData() {
        // Arrange and Act and Assert
        answer(Optional.of(BetaStopReason.REFUSAL), READING);
        assertUnreadable();
        answer(Optional.of(BetaStopReason.MAX_TOKENS), READING);
        assertUnreadable();
        answer(Optional.empty(), READING);
        assertUnreadable();
    }

    @Test
    void anAnswerWithNoTextOrNoSectionListIsUnreadable() {
        // Arrange and Act and Assert
        answer(Optional.of(BetaStopReason.END_TURN));
        assertUnreadable();
        answer(Optional.of(BetaStopReason.END_TURN), new ResumeReading(true, READING.header(), null));
        assertUnreadable();
    }

    @Test
    @SuppressWarnings("unchecked")
    void anAnswerThatDoesNotMatchTheSchemaIsUnreadable() {
        // Arrange
        StructuredMessage<ResumeReading> message = mock(StructuredMessage.class);
        when(message.stopReason()).thenReturn(Optional.of(BetaStopReason.END_TURN));
        when(message.content()).thenThrow(new AnthropicInvalidDataException("not json", null));
        when(client.beta().messages().create(any(StructuredMessageCreateParams.class))).thenReturn(message);

        // Act and Assert
        assertUnreadable();
    }

    @Test
    void anApiErrorIsUnreadableAndCarriesNothingFromTheRequest() {
        // Arrange
        when(client.beta().messages().create(any(StructuredMessageCreateParams.class)))
                .thenThrow(new AnthropicInvalidDataException("secret detail from the request", null));

        // Act
        DegreeAuditException error = assertThrows(DegreeAuditException.class, () -> reader.read(FAKE_PDF));

        // Assert
        assertEquals(DegreeAuditException.Kind.UNREADABLE, error.kind());
        assertFalse(error.getMessage().contains("secret"));
    }

    @Test
    void theSchemaRoundTripsThroughTheSdksOwnJsonMapper() throws Exception {
        // Arrange
        String json = """
                {"isResume":true,"header":{"name":"Sample Student","contactLine":"555.010.0100 · sample@example.edu"},
                 "sections":[{"title":"Experience","entries":[{"mark":"SB","heading":"Sample Bank",
                 "role":"Analyst Intern","place":"New Orleans, LA","dates":"Jun 2026 – Aug 2026",
                 "bullets":[{"lead":"Built a model","rest":" that saved time."}]}]}]}""";

        // Act
        ResumeReading read = ObjectMappers.jsonMapper().readValue(json, ResumeReading.class);

        // Assert
        assertEquals(READING, read);
    }
}
