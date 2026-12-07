package com.streetcar.backend.service;

import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.charset.StandardCharsets;

/**
 * Recorded audio and the container its bytes are in, told from the bytes themselves rather than from the
 * file name or content type the client sent. Held in memory for one request only, never written anywhere
 * but a converter's own temporary files.
 */
public record AudioClip(byte[] bytes, Format format) {

    /** The containers a browser or a phone records in. */
    public enum Format {
        WAV("wav", "audio/wav"),
        M4A("m4a", "audio/mp4"),
        WEBM("webm", "audio/webm"),
        OGG("ogg", "audio/ogg"),
        MP3("mp3", "audio/mpeg"),
        FLAC("flac", "audio/flac"),
        /** Raw AAC in ADTS frames, as some Android recorders write it. */
        AAC("aac", "audio/aac");

        private final String extension;
        private final String mediaType;

        Format(String extension, String mediaType) {
            this.extension = extension;
            this.mediaType = mediaType;
        }

        public String extension() {
            return extension;
        }

        public String mediaType() {
            return mediaType;
        }
    }

    /**
     * Reads the container from the first bytes.
     *
     * @throws VoiceException unreadable audio when the bytes are empty or in no container listed above
     */
    public static AudioClip of(byte[] bytes) {
        if (bytes == null || bytes.length < 12) {
            throw VoiceException.unreadableAudio();
        }
        return new AudioClip(bytes, sniff(bytes));
    }

    private static Format sniff(byte[] b) {
        if (ascii(b, 0, "RIFF") && ascii(b, 8, "WAVE")) {
            return Format.WAV;
        }
        if (ascii(b, 4, "ftyp")) {
            return Format.M4A;
        }
        if ((b[0] & 0xFF) == 0x1A && (b[1] & 0xFF) == 0x45 && (b[2] & 0xFF) == 0xDF && (b[3] & 0xFF) == 0xA3) {
            return Format.WEBM;
        }
        if (ascii(b, 0, "OggS")) {
            return Format.OGG;
        }
        if (ascii(b, 0, "fLaC")) {
            return Format.FLAC;
        }
        if (ascii(b, 0, "ID3")) {
            return Format.MP3;
        }
        if ((b[0] & 0xFF) == 0xFF && (b[1] & 0xF6) == 0xF0) {
            // An ADTS header: twelve sync bits and layer 00.
            return Format.AAC;
        }
        if ((b[0] & 0xFF) == 0xFF && (b[1] & 0xE0) == 0xE0) {
            return Format.MP3;
        }
        throw VoiceException.unreadableAudio();
    }

    private static boolean ascii(byte[] bytes, int offset, String text) {
        byte[] wanted = text.getBytes(StandardCharsets.US_ASCII);
        if (bytes.length < offset + wanted.length) {
            return false;
        }
        for (int i = 0; i < wanted.length; i++) {
            if (bytes[offset + i] != wanted[i]) {
                return false;
            }
        }
        return true;
    }

    /**
     * Whether this is a WAV of 16-bit PCM, one channel at 16 kHz: what Wispr Flow takes. The "fmt " chunk is
     * found by walking the RIFF chunks, so a WAV with other chunks before it is still read correctly.
     */
    public boolean isPcm16kMono() {
        if (format != Format.WAV) {
            return false;
        }
        ByteBuffer wav = ByteBuffer.wrap(bytes).order(ByteOrder.LITTLE_ENDIAN);
        int at = 12;
        while (at + 8 <= bytes.length) {
            int size = wav.getInt(at + 4);
            if (ascii(bytes, at, "fmt ")) {
                if (size < 16 || at + 8 + 16 > bytes.length) {
                    return false;
                }
                int encoding = wav.getShort(at + 8) & 0xFFFF;
                int channels = wav.getShort(at + 10) & 0xFFFF;
                int sampleRate = wav.getInt(at + 12);
                int bits = wav.getShort(at + 22) & 0xFFFF;
                return encoding == 1 && channels == 1 && sampleRate == 16000 && bits == 16;
            }
            if (size < 0) {
                return false;
            }
            // Chunks are padded to an even length.
            at += 8 + size + (size & 1);
        }
        return false;
    }
}
