import { afterEach, describe, expect, test, vi } from "vitest";
import { TARGET_SAMPLE_RATE, encodeWav, toWav16kMono } from "./wav";

const ascii = (view, offset, length) =>
  String.fromCharCode(...Array.from({ length }, (_, i) => view.getUint8(offset + i)));

const blobBytes = (blob) =>
  new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.readAsArrayBuffer(blob);
  });

describe("encodeWav", () => {
  test("writes a RIFF WAVE header for 16-bit PCM, one channel at 16 kHz", () => {
    // Arrange
    const samples = new Float32Array([0, 0.5, -0.5, 1]);

    // Act
    const view = new DataView(encodeWav(samples, 16000));

    // Assert
    expect(ascii(view, 0, 4)).toBe("RIFF");
    expect(view.getUint32(4, true)).toBe(36 + samples.length * 2);
    expect(ascii(view, 8, 4)).toBe("WAVE");
    expect(ascii(view, 12, 4)).toBe("fmt ");
    expect(view.getUint32(16, true)).toBe(16);
    expect(view.getUint16(20, true)).toBe(1); // PCM
    expect(view.getUint16(22, true)).toBe(1); // mono
    expect(view.getUint32(24, true)).toBe(16000);
    expect(view.getUint32(28, true)).toBe(32000);
    expect(view.getUint16(32, true)).toBe(2);
    expect(view.getUint16(34, true)).toBe(16);
    expect(ascii(view, 36, 4)).toBe("data");
    expect(view.getUint32(40, true)).toBe(8);
    expect(view.byteLength).toBe(44 + 8);
  });

  test("scales each sample to a signed 16-bit integer and clamps what is out of range", () => {
    // Arrange
    const samples = new Float32Array([0, 1, -1, 2, -2, 0.5]);

    // Act
    const view = new DataView(encodeWav(samples));

    // Assert
    const pcm = Array.from({ length: samples.length }, (_, i) => view.getInt16(44 + i * 2, true));
    expect(pcm).toEqual([0, 32767, -32768, 32767, -32768, 16383]);
    expect(TARGET_SAMPLE_RATE).toBe(16000);
  });
});

describe("toWav16kMono", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  test("decodes the recording and renders it to one channel at 16 kHz before writing the WAV", async () => {
    // Arrange
    const decoded = { duration: 0.5, numberOfChannels: 2, sampleRate: 48000 };
    const decodeAudioData = vi.fn().mockResolvedValue(decoded);
    const close = vi.fn();
    const source = { connect: vi.fn(), start: vi.fn(), buffer: null };
    const offlineArgs = [];
    vi.stubGlobal("AudioContext", class {
      decodeAudioData = decodeAudioData;
      close = close;
    });
    vi.stubGlobal("OfflineAudioContext", class {
      constructor(...args) {
        offlineArgs.push(args);
        this.length = args[1];
      }

      destination = "speakers";

      createBufferSource() {
        return source;
      }

      startRendering() {
        return Promise.resolve({ getChannelData: () => new Float32Array(this.length).fill(0.25) });
      }
    });
    const recording = new Blob([new Uint8Array([1, 2, 3])], { type: "audio/webm" });

    // Act
    const wav = await toWav16kMono(recording);

    // Assert
    expect(decodeAudioData).toHaveBeenCalledTimes(1);
    expect(close).toHaveBeenCalled();
    expect(offlineArgs[0]).toEqual([1, 8000, 16000]);
    expect(source.buffer).toBe(decoded);
    expect(source.connect).toHaveBeenCalledWith("speakers");
    expect(source.start).toHaveBeenCalledWith(0);
    expect(wav.type).toBe("audio/wav");
    const view = new DataView(await blobBytes(wav));
    expect(view.getUint32(24, true)).toBe(16000);
    expect(view.getUint16(22, true)).toBe(1);
    expect(view.getUint32(40, true)).toBe(8000 * 2);
    expect(view.getInt16(44, true)).toBe(8191);
  });

  test("a browser without audio contexts says it cannot prepare the recording", async () => {
    // Arrange
    vi.stubGlobal("AudioContext", undefined);
    vi.stubGlobal("webkitAudioContext", undefined);

    // Act and Assert
    await expect(toWav16kMono(new Blob([]))).rejects.toThrow("This browser cannot prepare a recording.");
  });
});
