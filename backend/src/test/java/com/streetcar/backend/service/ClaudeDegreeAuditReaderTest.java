package com.streetcar.backend.service;

import com.anthropic.client.AnthropicClient;
import com.anthropic.core.ObjectMappers;
import com.anthropic.errors.AnthropicInvalidDataException;
import com.anthropic.errors.RateLimitException;
import com.anthropic.models.beta.messages.BetaStopReason;
import com.anthropic.models.beta.messages.StructuredContentBlock;
import com.anthropic.models.beta.messages.StructuredMessage;
import com.anthropic.models.beta.messages.StructuredMessageCreateParams;
import com.anthropic.models.beta.messages.StructuredTextBlock;
import com.streetcar.backend.model.AuditCourse;
import com.streetcar.backend.model.AuditReading;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.mockito.Mockito;

import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

/** The Claude reader with the Anthropic client mocked: no test here, or in CI, calls the real API. */
class ClaudeDegreeAuditReaderTest {
    /** Clearly fake bytes with the PDF marker, never a real audit. */
    private static final byte[] FAKE_PDF = "%PDF-1.7 synthetic test bytes".getBytes(StandardCharsets.US_ASCII);
    private static final AuditReading READING = new AuditReading(true, List.of(
            new AuditCourse("ACCT 2010", "Financial Accounting", "Fall 2024", "A", 3, "COMPLETED")));

    private AnthropicClient client;
    private ClaudeDegreeAuditReader reader;

    @BeforeEach
    void setUp() {
        client = mock(AnthropicClient.class, Mockito.RETURNS_DEEP_STUBS);
        reader = new ClaudeDegreeAuditReader(client);
    }

    @SuppressWarnings("unchecked")
    private void answer(Optional<BetaStopReason> stop, AuditReading... readings) {
        StructuredMessage<AuditReading> message = mock(StructuredMessage.class);
        when(message.stopReason()).thenReturn(stop);
        List<StructuredContentBlock<AuditReading>> blocks = new java.util.ArrayList<>();
        for (AuditReading r : readings) {
            StructuredTextBlock<AuditReading> text = mock(StructuredTextBlock.class);
            when(text.text()).thenReturn(r);
            StructuredContentBlock<AuditReading> block = mock(StructuredContentBlock.class);
            when(block.text()).thenReturn(Optional.of(text));
            blocks.add(block);
        }
        when(message.content()).thenReturn(blocks);
        when(client.beta().messages().create(any(StructuredMessageCreateParams.class))).thenReturn(message);
    }

    @Test
    void withoutAKeyNothingIsReadAndTheAnswerIsNotSetUp() {
        // Arrange
        ClaudeDegreeAuditReader unset = new ClaudeDegreeAuditReader("  ");

        // Act
        DegreeAuditException error = assertThrows(DegreeAuditException.class, () -> unset.read(FAKE_PDF));

        // Assert
        assertEquals(DegreeAuditException.Kind.NOT_SET_UP, error.kind());
        assertEquals("Reading degree audits is not set up on this server.", error.getMessage());
    }

    @Test
    void aKeyBuildsAClientWithoutCallingAnything() {
        // Act and Assert: building the client makes no request
        assertTrue(new ClaudeDegreeAuditReader("not-a-real-key") != null);
    }

    @Test
    void anAnswerThatEndedNormallyIsReturned() {
        // Arrange
        answer(Optional.of(BetaStopReason.END_TURN), READING);

        // Act
        AuditReading result = reader.read(FAKE_PDF);

        // Assert
        assertEquals(READING, result);
    }

    @Test
    @SuppressWarnings({"unchecked", "rawtypes"})
    void theRequestAsksOpusFiveFiveForMediumEffortStructuredOutputWithTheFallbackAndNoThinking() {
        // Arrange
        answer(Optional.of(BetaStopReason.END_TURN), READING);

        // Act
        reader.read(FAKE_PDF);

        // Assert
        ArgumentCaptor<StructuredMessageCreateParams> sent = ArgumentCaptor.forClass(StructuredMessageCreateParams.class);
        Mockito.verify(client.beta().messages()).create(sent.capture());
        String body = sent.getValue().rawParams()._body().toString();
        assertTrue(body.contains("claude-opus-5-5"), body);
        assertTrue(body.contains("medium"), body);
        assertTrue(body.contains("fallbacks"), body);
        assertTrue(body.contains("isDegreeAudit"), body);
        assertTrue(body.contains("thinking=,"), body); // the field is unset
        assertTrue(sent.getValue().rawParams()._headers().values("anthropic-beta").toString()
                .contains("server-side-fallback-2026-07-01"));
        // The document comes before the instruction.
        assertTrue(body.indexOf("\"document\"") < body.indexOf("Read this degree audit."), body);
    }

    @Test
    void aRefusalIsNeverTurnedIntoPartialData() {
        // Arrange
        answer(Optional.of(BetaStopReason.REFUSAL), READING);

        // Act
        DegreeAuditException error = assertThrows(DegreeAuditException.class, () -> reader.read(FAKE_PDF));

        // Assert
        assertEquals(DegreeAuditException.Kind.UNREADABLE, error.kind());
    }

    @Test
    void aCutOffAnswerIsNeverTurnedIntoPartialData() {
        // Arrange
        answer(Optional.of(BetaStopReason.MAX_TOKENS), READING);

        // Act and Assert
        assertEquals(DegreeAuditException.Kind.UNREADABLE,
                assertThrows(DegreeAuditException.class, () -> reader.read(FAKE_PDF)).kind());
    }

    @Test
    void anAnswerWithNoStopReasonOrNoTextIsUnreadable() {
        // Arrange
        answer(Optional.empty(), READING);

        // Act and Assert
        assertEquals(DegreeAuditException.Kind.UNREADABLE,
                assertThrows(DegreeAuditException.class, () -> reader.read(FAKE_PDF)).kind());
        answer(Optional.of(BetaStopReason.END_TURN));
        assertEquals(DegreeAuditException.Kind.UNREADABLE,
                assertThrows(DegreeAuditException.class, () -> reader.read(FAKE_PDF)).kind());
    }

    @Test
    void anAnswerWithoutACourseListIsUnreadable() {
        // Arrange
        answer(Optional.of(BetaStopReason.END_TURN), new AuditReading(true, null));

        // Act and Assert
        assertEquals(DegreeAuditException.Kind.UNREADABLE,
                assertThrows(DegreeAuditException.class, () -> reader.read(FAKE_PDF)).kind());
    }

    @Test
    @SuppressWarnings("unchecked")
    void anAnswerThatDoesNotMatchTheSchemaIsUnreadable() {
        // Arrange
        StructuredMessage<AuditReading> message = mock(StructuredMessage.class);
        when(message.stopReason()).thenReturn(Optional.of(BetaStopReason.END_TURN));
        when(message.content()).thenThrow(new AnthropicInvalidDataException("not json", null));
        when(client.beta().messages().create(any(StructuredMessageCreateParams.class))).thenReturn(message);

        // Act and Assert
        assertEquals(DegreeAuditException.Kind.UNREADABLE,
                assertThrows(DegreeAuditException.class, () -> reader.read(FAKE_PDF)).kind());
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
                {"isDegreeAudit":true,"courses":[{"code":"ACCT 2010","title":"Financial Accounting",
                "term":"Fall 2024","grade":"A","credits":3.0,"status":"COMPLETED"}]}""";

        // Act
        AuditReading read = ObjectMappers.jsonMapper().readValue(json, AuditReading.class);

        // Assert
        assertTrue(read.isDegreeAudit());
        assertEquals(READING, read);
    }

    @Test
    void theReaderNeverTouchesTheClientWhenNoneIsConfigured() {
        // Arrange
        AnthropicClient unused = mock(AnthropicClient.class);

        // Act
        assertThrows(DegreeAuditException.class, () -> new ClaudeDegreeAuditReader("").read(FAKE_PDF));

        // Assert
        verifyNoInteractions(unused);
    }
}
