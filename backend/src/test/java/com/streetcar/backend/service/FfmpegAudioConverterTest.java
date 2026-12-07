package com.streetcar.backend.service;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.DisabledOnOs;
import org.junit.jupiter.api.condition.OS;
import org.junit.jupiter.api.io.TempDir;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.util.List;
import java.util.stream.Stream;

import static org.junit.jupiter.api.Assertions.assertArrayEquals;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * The ffmpeg conversion, run against small stand-in scripts so the tests need no ffmpeg: one that writes a known
 * WAV where ffmpeg would, one that fails, one that never finishes.
 */
@DisabledOnOs(OS.WINDOWS)
class FfmpegAudioConverterTest {
    @TempDir
    Path scripts;

    /** A stand-in for ffmpeg: answers -version, and otherwise runs {@code body} with the output path as $out. */
    private String fakeFfmpeg(String body) throws IOException {
        Path wav = scripts.resolve("known.wav");
        Files.write(wav, TestAudio.wav16k());
        Path script = scripts.resolve("ffmpeg-" + Math.abs(body.hashCode()));
        Files.writeString(script, """
                #!/bin/sh
                if [ "$2" = "-version" ]; then exit 0; fi
                for arg in "$@"; do out="$arg"; done
                for arg in "$@"; do if [ "$prev" = "-i" ]; then in="$arg"; fi; prev="$arg"; done
                echo "$in" > "%s/last-input"
                """.formatted(scripts) + body.replace("$wav", wav.toString()) + "\n");
        assertTrue(script.toFile().setExecutable(true));
        return script.toString();
    }

    @Test
    void aMissingBinaryIsNotAvailableAndConvertingIsUnsupported() {
        // Arrange
        FfmpegAudioConverter missing = new FfmpegAudioConverter("/nonexistent/ffmpeg-for-tests");

        // Act and Assert
        assertFalse(missing.available());
        assertFalse(missing.available());
        assertEquals(VoiceException.Kind.UNSUPPORTED_AUDIO,
                assertThrows(VoiceException.class, () -> missing.toPcm16kMonoWav(AudioClip.of(TestAudio.m4a()))).kind());
    }

    @Test
    void aConversionReturnsWhatFfmpegWroteAndLeavesNoFileBehind() throws IOException {
        // Arrange
        FfmpegAudioConverter converter = new FfmpegAudioConverter(fakeFfmpeg("cp \"$wav\" \"$out\""));

        // Act
        AudioClip wav = converter.toPcm16kMonoWav(AudioClip.of(TestAudio.m4a()));

        // Assert
        assertTrue(converter.available());
        assertArrayEquals(TestAudio.wav16k(), wav.bytes());
        assertTrue(wav.isPcm16kMono());
        Path input = Path.of(Files.readString(scripts.resolve("last-input")).strip());
        assertTrue(input.getFileName().toString().endsWith(".m4a"));
        assertFalse(Files.exists(input));
        assertFalse(Files.exists(input.getParent()));
    }

    @Test
    void aFailedOrEmptyConversionIsUnreadableAudio() throws IOException {
        // Arrange
        FfmpegAudioConverter failing = new FfmpegAudioConverter(fakeFfmpeg("exit 1"));
        FfmpegAudioConverter silent = new FfmpegAudioConverter(fakeFfmpeg("exit 0"));

        // Act and Assert
        assertEquals(VoiceException.Kind.UNREADABLE_AUDIO,
                assertThrows(VoiceException.class, () -> failing.toPcm16kMonoWav(AudioClip.of(TestAudio.aac()))).kind());
        assertEquals(VoiceException.Kind.UNREADABLE_AUDIO,
                assertThrows(VoiceException.class, () -> silent.toPcm16kMonoWav(AudioClip.of(TestAudio.aac()))).kind());
    }

    @Test
    void aConversionThatTakesTooLongIsStoppedAndUnreadable() throws IOException {
        // Arrange
        FfmpegAudioConverter stuck = new FfmpegAudioConverter(fakeFfmpeg("sleep 5"), Duration.ofMillis(300));

        // Act and Assert
        assertEquals(VoiceException.Kind.UNREADABLE_AUDIO,
                assertThrows(VoiceException.class, () -> stuck.toPcm16kMonoWav(AudioClip.of(TestAudio.m4a()))).kind());
    }

    @Test
    void theCommandAsksForOneChannelAt16kIn16BitPcm() {
        // Arrange
        FfmpegAudioConverter converter = new FfmpegAudioConverter("ffmpeg");

        // Act
        List<String> command = converter.command(Path.of("in.m4a"), Path.of("out.wav"));

        // Assert
        assertEquals("ffmpeg", command.get(0));
        String joined = String.join(" ", command);
        assertTrue(joined.contains("-nostdin"));
        assertTrue(joined.contains("-i in.m4a"));
        assertTrue(joined.contains("-ac 1 -ar 16000 -c:a pcm_s16le -f wav out.wav"));
        assertEquals(Stream.of("-loglevel", "error").toList(),
                command.subList(command.indexOf("-loglevel"), command.indexOf("-loglevel") + 2));
    }
}
