package com.streetcar.backend.service;

import com.streetcar.backend.model.Concern;
import com.streetcar.backend.model.ConcernDraft;
import com.streetcar.backend.model.VoiceConcerns;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.doReturn;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

/** Turning a recording into proposed concerns, with the transcriber, Claude and ffmpeg all mocked. */
class VoiceConcernServiceTest {
    private static final byte[] WAV = TestAudio.wav16k();
    private static final String SAID = "  I am worried about rent in New York and the Goldman screen.  ";

    private Transcriber transcriber;
    private ConcernSummarizer summarizer;
    private FfmpegAudioConverter converter;
    private VoiceConcernService service;

    @BeforeEach
    void setUp() {
        transcriber = mock(Transcriber.class);
        summarizer = mock(ConcernSummarizer.class);
        converter = mock(FfmpegAudioConverter.class);
        when(transcriber.configured()).thenReturn(true);
        when(summarizer.configured()).thenReturn(true);
        when(transcriber.accepts(any())).thenAnswer(call -> ((AudioClip) call.getArgument(0)).isPcm16kMono());
        when(transcriber.transcribe(any())).thenReturn(SAID);
        when(summarizer.summarize(anyString())).thenReturn(List.of(
                new ConcernDraft("Rent in New York", "No family help with the move."),
                new ConcernDraft("The Goldman screen", "I need more reps.")));
        service = new VoiceConcernService(transcriber, summarizer, converter);
    }

    private VoiceException.Kind failure(byte[] audio) {
        return assertThrows(VoiceException.class, () -> service.propose(audio)).kind();
    }

    @Test
    void voiceIsAvailableOnlyWithATranscriberAndClaude() {
        // Act and Assert
        assertTrue(service.available());
        when(summarizer.configured()).thenReturn(false);
        assertFalse(service.available());
        when(summarizer.configured()).thenReturn(true);
        when(transcriber.configured()).thenReturn(false);
        assertFalse(service.available());
    }

    @Test
    void aRecordingBecomesTheTranscriptAndTheProposedConcernsWithTones() {
        // Act
        VoiceConcerns proposal = service.propose(WAV);

        // Assert
        assertEquals(SAID.strip(), proposal.transcript());
        assertEquals(List.of(new Concern("Rent in New York", "No family help with the move.", "rose"),
                new Concern("The Goldman screen", "I need more reps.", "amber")), proposal.concerns());
        verify(summarizer).summarize(SAID.strip());
        verifyNoInteractions(converter);
    }

    @Test
    void withoutBothServicesNothingIsSentAnywhere() {
        // Arrange
        when(summarizer.configured()).thenReturn(false);

        // Act and Assert
        assertEquals(VoiceException.Kind.NOT_SET_UP, failure(WAV));
        verify(transcriber, never()).transcribe(any());
    }

    @Test
    void anEmptyOrUnknownUploadIsUnreadable() {
        // Act and Assert
        assertEquals(VoiceException.Kind.UNREADABLE_AUDIO, failure(new byte[0]));
        assertEquals(VoiceException.Kind.UNREADABLE_AUDIO, failure(null));
        assertEquals(VoiceException.Kind.UNREADABLE_AUDIO, failure("%PDF-1.7 not audio at all".getBytes()));
        verify(transcriber, never()).transcribe(any());
    }

    @Test
    void overTenMegabytesIsTooLarge() {
        // Arrange
        byte[] big = Arrays.copyOf(WAV, (int) VoiceConcernService.MAX_AUDIO_BYTES + 1);

        // Act and Assert
        assertEquals(VoiceException.Kind.TOO_LARGE, failure(big));
    }

    @Test
    void audioTheServiceCannotTakeIsConvertedFirst() {
        // Arrange
        AudioClip converted = AudioClip.of(WAV);
        when(converter.toPcm16kMonoWav(any())).thenReturn(converted);

        // Act
        service.propose(TestAudio.m4a());

        // Assert
        verify(transcriber).transcribe(converted);
    }

    @Test
    void audioThatCannotBeTakenOrConvertedIsUnsupported() {
        // Arrange
        when(converter.toPcm16kMonoWav(any())).thenThrow(VoiceException.unsupportedAudio());

        // Act and Assert
        assertEquals(VoiceException.Kind.UNSUPPORTED_AUDIO, failure(TestAudio.m4a()));
        verify(transcriber, never()).transcribe(any());
    }

    @Test
    void silenceIsNothingSaidAndClaudeIsNotAsked() {
        // Arrange
        when(transcriber.transcribe(any())).thenReturn("   ");

        // Act and Assert
        assertEquals(VoiceException.Kind.NOTHING_SAID, failure(WAV));
        when(transcriber.transcribe(any())).thenReturn(null);
        assertEquals(VoiceException.Kind.NOTHING_SAID, failure(WAV));
        verify(summarizer, never()).summarize(anyString());
    }

    @Test
    void aTranscriptWithNoConcernIsNothingSaid() {
        // Arrange
        when(summarizer.summarize(anyString())).thenReturn(List.of());

        // Act and Assert
        assertEquals(VoiceException.Kind.NOTHING_SAID, failure(WAV));
        when(summarizer.summarize(anyString())).thenReturn(List.of(new ConcernDraft("  ", "!!")));
        assertEquals(VoiceException.Kind.NOTHING_SAID, failure(WAV));
    }

    @Test
    void aProviderFailurePassesThrough() {
        // Arrange
        when(transcriber.transcribe(any())).thenThrow(VoiceException.providerFailed());

        // Act and Assert
        assertEquals(VoiceException.Kind.PROVIDER_FAILED, failure(WAV));
        doReturn(SAID).when(transcriber).transcribe(any());
        when(summarizer.summarize(anyString())).thenThrow(VoiceException.providerFailed());
        assertEquals(VoiceException.Kind.PROVIDER_FAILED, failure(WAV));
    }

    @Test
    void theCopyRulesAreHeldServerSide() {
        // Act and Assert
        assertEquals("Rent, it is too high.", VoiceConcernService.plain("Rent — it is too high!"));
        assertEquals("Screen, mock went badly", VoiceConcernService.plain("Screen–mock went badly"));
        assertEquals("Offers in 3 to 5 weeks", VoiceConcernService.plain("Offers in 3–5 weeks"));
        assertEquals("Really?", VoiceConcernService.plain("Really?!"));
        assertEquals("Wow.", VoiceConcernService.plain("Wow!!!"));
        assertEquals("Moving to NYC", VoiceConcernService.plain("Moving to NYC 😬🏙️"));
        assertEquals("Stars and hearts", VoiceConcernService.plain("Stars ⭐ and hearts ❤️"));
        assertEquals("A list, with a gap", VoiceConcernService.plain("— A list —, with   a gap —"));
        assertEquals("", VoiceConcernService.plain(null));
    }

    @Test
    void titlesAndDetailsAreCutToTheirLimitsAtAWord() {
        // Arrange
        String longTitle = "My worry about the technical screen and everything that comes after it in the spring";
        String longDetail = "word ".repeat(80).strip();

        // Act
        List<Concern> tidied = VoiceConcernService.tidy(List.of(new ConcernDraft(longTitle + ".", longDetail)));

        // Assert
        String title = tidied.get(0).title();
        assertTrue(title.length() <= ConcernService.MAX_TITLE, title);
        assertTrue(longTitle.startsWith(title), title);
        assertFalse(title.endsWith(" "));
        assertTrue(tidied.get(0).detail().length() <= ConcernService.MAX_DETAIL);
        assertTrue(tidied.get(0).detail().endsWith("word"));
        assertEquals("x".repeat(60), VoiceConcernService.clip("x".repeat(70), 60));
    }

    @Test
    void aFinalPeriodLeavesTheTitleAndRepeatsBlanksAndExtrasAreDropped() {
        // Arrange
        List<ConcernDraft> drafts = new ArrayList<>();
        drafts.add(new ConcernDraft("Rent.", "Too high."));
        drafts.add(new ConcernDraft("rent", "Said twice."));
        drafts.add(null);
        drafts.add(new ConcernDraft("", "No title."));
        for (int i = 0; i < 8; i++) {
            drafts.add(new ConcernDraft("Worry " + i, "Detail " + i + "."));
        }

        // Act
        List<Concern> tidied = VoiceConcernService.tidy(drafts);

        // Assert
        assertEquals(ConcernService.MAX_CONCERNS, tidied.size());
        assertEquals("Rent", tidied.get(0).title());
        assertEquals("Worry 0", tidied.get(1).title());
        assertEquals("amber", tidied.get(1).tone());
        assertTrue(VoiceConcernService.tidy(null).isEmpty());
    }
}
