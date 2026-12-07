package com.streetcar.backend.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.attribute.PosixFilePermissions;
import java.time.Duration;
import java.util.List;
import java.util.concurrent.TimeUnit;

/**
 * Converts a recording to a 16 kHz mono 16-bit PCM WAV with ffmpeg, for a phone's m4a or AAC when the only
 * transcription service set up takes WAV alone (Wispr Flow). The backend image installs ffmpeg; where it is
 * missing (a laptop without it) {@link #available()} is false and such a recording answers 415.
 *
 * <p>An m4a keeps its index at the end of the file, so ffmpeg needs to seek and cannot read it from a pipe. The
 * clip is written to a private temporary folder for the conversion and the folder is deleted straight after,
 * whatever happens; ffmpeg's own output is discarded, never logged.
 */
@Component
public class FfmpegAudioConverter {
    private static final Logger LOG = LoggerFactory.getLogger(FfmpegAudioConverter.class);
    private static final Duration PROBE_TIMEOUT = Duration.ofSeconds(5);
    private static final Duration CONVERT_TIMEOUT = Duration.ofSeconds(60);

    private final String binary;
    private final Duration timeout;
    private volatile Boolean available;

    @Autowired
    public FfmpegAudioConverter(@Value("${voice.ffmpeg:ffmpeg}") String binary) {
        this(binary, CONVERT_TIMEOUT);
    }

    FfmpegAudioConverter(String binary, Duration timeout) {
        this.binary = binary;
        this.timeout = timeout;
    }

    /** Whether ffmpeg runs here, checked once. */
    public boolean available() {
        Boolean known = available;
        if (known == null) {
            known = run(List.of(binary, "-hide_banner", "-version"), PROBE_TIMEOUT);
            available = known;
            if (!known) {
                LOG.info("ffmpeg is not available, so recordings only a converter could read answer 415");
            }
        }
        return known;
    }

    /**
     * The clip as a 16 kHz mono 16-bit PCM WAV.
     *
     * @throws VoiceException unsupported audio when ffmpeg is not here, unreadable audio when it cannot read the clip
     */
    public AudioClip toPcm16kMonoWav(AudioClip clip) {
        if (!available()) {
            throw VoiceException.unsupportedAudio();
        }
        Path folder = null;
        try {
            folder = privateFolder();
            Path in = folder.resolve("in." + clip.format().extension());
            Path out = folder.resolve("out.wav");
            Files.write(in, clip.bytes());
            boolean converted = run(command(in, out), timeout);
            if (!converted || !Files.isRegularFile(out)) {
                throw VoiceException.unreadableAudio();
            }
            return AudioClip.of(Files.readAllBytes(out));
        } catch (IOException error) {
            LOG.warn("A recording could not be converted: {}", error.getClass().getSimpleName());
            throw VoiceException.unreadableAudio();
        } finally {
            delete(folder);
        }
    }

    /** ffmpeg's arguments: quiet, never asking anything, one channel at 16 kHz in signed 16-bit PCM. */
    List<String> command(Path in, Path out) {
        return List.of(binary, "-nostdin", "-hide_banner", "-loglevel", "error", "-y", "-i", in.toString(),
                "-vn", "-ac", "1", "-ar", "16000", "-c:a", "pcm_s16le", "-f", "wav", out.toString());
    }

    private static Path privateFolder() throws IOException {
        try {
            return Files.createTempDirectory("voice-",
                    PosixFilePermissions.asFileAttribute(PosixFilePermissions.fromString("rwx------")));
        } catch (UnsupportedOperationException notPosix) {
            return Files.createTempDirectory("voice-");
        }
    }

    private static boolean run(List<String> command, Duration limit) {
        Process process = null;
        try {
            process = new ProcessBuilder(command)
                    .redirectOutput(ProcessBuilder.Redirect.DISCARD)
                    .redirectError(ProcessBuilder.Redirect.DISCARD)
                    .start();
            process.getOutputStream().close();
            if (!process.waitFor(limit.toMillis(), TimeUnit.MILLISECONDS)) {
                return false;
            }
            return process.exitValue() == 0;
        } catch (IOException error) {
            return false;
        } catch (InterruptedException error) {
            Thread.currentThread().interrupt();
            return false;
        } finally {
            if (process != null && process.isAlive()) {
                process.destroyForcibly();
            }
        }
    }

    private static void delete(Path folder) {
        if (folder == null) {
            return;
        }
        try (var files = Files.list(folder)) {
            for (Path file : files.toList()) {
                Files.deleteIfExists(file);
            }
            Files.deleteIfExists(folder);
        } catch (IOException error) {
            LOG.warn("A temporary recording folder could not be deleted: {}", error.getClass().getSimpleName());
        }
    }
}
