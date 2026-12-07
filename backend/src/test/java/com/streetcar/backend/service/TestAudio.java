package com.streetcar.backend.service;

import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.charset.StandardCharsets;

/** Invented audio bytes for the voice tests: a silent PCM WAV of any shape, and the first bytes of other containers. */
public final class TestAudio {
    private TestAudio() {}

    /** A silent WAV: 44-byte header, then {@code samples} frames of 16-bit (or {@code bits}) PCM. */
    public static byte[] wav(int sampleRate, int channels, int bits, int samples) {
        int dataSize = samples * channels * bits / 8;
        ByteBuffer wav = ByteBuffer.allocate(44 + dataSize).order(ByteOrder.LITTLE_ENDIAN);
        wav.put("RIFF".getBytes(StandardCharsets.US_ASCII)).putInt(36 + dataSize)
                .put("WAVE".getBytes(StandardCharsets.US_ASCII))
                .put("fmt ".getBytes(StandardCharsets.US_ASCII)).putInt(16)
                .putShort((short) 1).putShort((short) channels).putInt(sampleRate)
                .putInt(sampleRate * channels * bits / 8).putShort((short) (channels * bits / 8)).putShort((short) bits)
                .put("data".getBytes(StandardCharsets.US_ASCII)).putInt(dataSize);
        return wav.array();
    }

    /** A 16 kHz mono 16-bit WAV, what the website sends and Wispr Flow takes. */
    public static byte[] wav16k() {
        return wav(16000, 1, 16, 1600);
    }

    /** The opening bytes of an m4a, as a phone records it: a box size, then "ftyp" and a brand. */
    public static byte[] m4a() {
        byte[] bytes = new byte[64];
        byte[] head = {0, 0, 0, 0x20, 'f', 't', 'y', 'p', 'M', '4', 'A', ' '};
        System.arraycopy(head, 0, bytes, 0, head.length);
        return bytes;
    }

    /** Raw AAC in ADTS frames. */
    public static byte[] aac() {
        byte[] bytes = new byte[64];
        bytes[0] = (byte) 0xFF;
        bytes[1] = (byte) 0xF1;
        return bytes;
    }
}
