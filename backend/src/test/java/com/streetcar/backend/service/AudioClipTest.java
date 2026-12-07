package com.streetcar.backend.service;

import org.junit.jupiter.api.Test;

import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.charset.StandardCharsets;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

/** Telling a recording's container from its bytes, and whether a WAV is what Wispr Flow takes. */
class AudioClipTest {

    private static byte[] startingWith(int... head) {
        byte[] bytes = new byte[32];
        for (int i = 0; i < head.length; i++) {
            bytes[i] = (byte) head[i];
        }
        return bytes;
    }

    private static byte[] ascii(String head) {
        byte[] bytes = new byte[32];
        byte[] text = head.getBytes(StandardCharsets.US_ASCII);
        System.arraycopy(text, 0, bytes, 0, text.length);
        return bytes;
    }

    @Test
    void eachContainerIsToldFromItsFirstBytes() {
        // Act and Assert
        assertEquals(AudioClip.Format.WAV, AudioClip.of(TestAudio.wav16k()).format());
        assertEquals(AudioClip.Format.M4A, AudioClip.of(TestAudio.m4a()).format());
        assertEquals(AudioClip.Format.AAC, AudioClip.of(TestAudio.aac()).format());
        assertEquals(AudioClip.Format.WEBM, AudioClip.of(startingWith(0x1A, 0x45, 0xDF, 0xA3)).format());
        assertEquals(AudioClip.Format.OGG, AudioClip.of(ascii("OggS")).format());
        assertEquals(AudioClip.Format.FLAC, AudioClip.of(ascii("fLaC")).format());
        assertEquals(AudioClip.Format.MP3, AudioClip.of(ascii("ID3")).format());
        assertEquals(AudioClip.Format.MP3, AudioClip.of(startingWith(0xFF, 0xFB)).format());
    }

    @Test
    void emptyShortOrUnknownBytesAreUnreadable() {
        // Act and Assert
        for (byte[] bytes : new byte[][] {null, new byte[0], new byte[5], ascii("%PDF-1.7 not audio")}) {
            assertEquals(VoiceException.Kind.UNREADABLE_AUDIO,
                    assertThrows(VoiceException.class, () -> AudioClip.of(bytes)).kind());
        }
    }

    @Test
    void onlyA16kMono16BitPcmWavIsWhatWisprTakes() {
        // Act and Assert
        assertTrue(AudioClip.of(TestAudio.wav16k()).isPcm16kMono());
        assertFalse(AudioClip.of(TestAudio.wav(44100, 1, 16, 10)).isPcm16kMono());
        assertFalse(AudioClip.of(TestAudio.wav(16000, 2, 16, 10)).isPcm16kMono());
        assertFalse(AudioClip.of(TestAudio.wav(16000, 1, 8, 10)).isPcm16kMono());
        assertFalse(AudioClip.of(TestAudio.m4a()).isPcm16kMono());
    }

    @Test
    void theFormatChunkIsFoundAfterOtherChunks() {
        // Arrange: a RIFF with a 3-byte (padded to 4) LIST chunk before "fmt ".
        byte[] plain = TestAudio.wav16k();
        ByteBuffer wav = ByteBuffer.allocate(plain.length + 12).order(ByteOrder.LITTLE_ENDIAN);
        wav.put(plain, 0, 12).put("LIST".getBytes(StandardCharsets.US_ASCII)).putInt(3).put(new byte[4])
                .put(plain, 12, plain.length - 12);

        // Act and Assert
        assertTrue(AudioClip.of(wav.array()).isPcm16kMono());
    }

    @Test
    void aWavWithNoFormatChunkOrABrokenOneIsNotTaken() {
        // Arrange
        byte[] noFmt = TestAudio.wav16k();
        noFmt[12] = 'j';
        byte[] cut = java.util.Arrays.copyOf(TestAudio.wav16k(), 24);
        byte[] negative = TestAudio.wav16k();
        noFmt[16] = (byte) 0xFF;
        noFmt[17] = (byte) 0xFF;
        noFmt[18] = (byte) 0xFF;
        noFmt[19] = (byte) 0xFF;
        negative[16] = 4;

        // Act and Assert
        assertFalse(AudioClip.of(noFmt).isPcm16kMono());
        assertFalse(AudioClip.of(cut).isPcm16kMono());
        assertFalse(AudioClip.of(negative).isPcm16kMono());
    }

    @Test
    void eachFormatNamesItsExtensionAndMediaType() {
        // Act and Assert
        assertEquals("m4a", AudioClip.Format.M4A.extension());
        assertEquals("audio/wav", AudioClip.Format.WAV.mediaType());
    }
}
