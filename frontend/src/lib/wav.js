// Turns a browser recording into what Wispr Flow takes: a WAV of 16-bit PCM,
// one channel at 16 kHz. The recording is decoded with an AudioContext,
// resampled to mono 16 kHz with an OfflineAudioContext, and the WAV header is
// written here by hand, so no library is needed (SCRUM-201).

export const TARGET_SAMPLE_RATE = 16000;

function writeAscii(view, offset, text) {
  for (let i = 0; i < text.length; i += 1) view.setUint8(offset + i, text.charCodeAt(i));
}

/**
 * A mono 16-bit PCM WAV of `samples` (floats from -1 to 1) at `sampleRate`:
 * the 44-byte RIFF header, then each sample clamped and scaled to a signed
 * 16-bit little-endian integer. Returns an ArrayBuffer.
 */
export function encodeWav(samples, sampleRate = TARGET_SAMPLE_RATE) {
  const bytesPerSample = 2;
  const dataSize = samples.length * bytesPerSample;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);
  writeAscii(view, 0, "RIFF");
  view.setUint32(4, 36 + dataSize, true);
  writeAscii(view, 8, "WAVE");
  writeAscii(view, 12, "fmt ");
  view.setUint32(16, 16, true); // the size of this format chunk
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // one channel
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * bytesPerSample, true); // bytes per second
  view.setUint16(32, bytesPerSample, true); // bytes per frame
  view.setUint16(34, 16, true); // bits per sample
  writeAscii(view, 36, "data");
  view.setUint32(40, dataSize, true);
  for (let i = 0; i < samples.length; i += 1) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(44 + i * bytesPerSample, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  return buffer;
}

/** The recording (a Blob in whatever the browser recorded) as a 16 kHz mono 16-bit WAV Blob. */
export async function toWav16kMono(recording) {
  const AudioContextImpl = globalThis.AudioContext || globalThis.webkitAudioContext;
  const OfflineImpl = globalThis.OfflineAudioContext || globalThis.webkitOfflineAudioContext;
  if (!AudioContextImpl || !OfflineImpl) throw new Error("This browser cannot prepare a recording.");
  const context = new AudioContextImpl();
  let decoded;
  try {
    decoded = await context.decodeAudioData(await recording.arrayBuffer());
  } finally {
    context.close?.();
  }
  const length = Math.max(1, Math.ceil(decoded.duration * TARGET_SAMPLE_RATE));
  // One output channel: the source's channels are mixed down to mono as it renders.
  const offline = new OfflineImpl(1, length, TARGET_SAMPLE_RATE);
  const source = offline.createBufferSource();
  source.buffer = decoded;
  source.connect(offline.destination);
  source.start(0);
  const rendered = await offline.startRendering();
  return new Blob([encodeWav(rendered.getChannelData(0), TARGET_SAMPLE_RATE)], { type: "audio/wav" });
}
