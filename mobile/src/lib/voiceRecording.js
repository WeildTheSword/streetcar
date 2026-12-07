// How the phone records a student talking through what is on their mind (SCRUM-201).
import { AudioQuality, IOSOutputFormat, RecordingPresets } from "expo-audio";
import { Platform } from "react-native";

/** The longest recording, in seconds. The API takes about five minutes and 10 MB. */
export const MAX_SECONDS = 300;

/* iOS records 16 kHz mono 16-bit linear PCM in a WAV file, what the transcription service reads best:
   32 KB a second, 9.6 MB at the limit. Android records its default AAC in an m4a (MPEG-4) file, at
   16 kHz mono and 64 kbit/s, which is speech-sized. The web entry is never used; the preset fills it. */
export function recordingOptions(os = Platform.OS) {
  if (os === "ios") {
    return {
      ...RecordingPresets.HIGH_QUALITY,
      extension: ".wav",
      sampleRate: 16000,
      numberOfChannels: 1,
      bitRate: 256000,
      ios: {
        extension: ".wav",
        sampleRate: 16000,
        outputFormat: IOSOutputFormat.LINEARPCM,
        audioQuality: AudioQuality.MAX,
        linearPCMBitDepth: 16,
        linearPCMIsBigEndian: false,
        linearPCMIsFloat: false,
      },
    };
  }
  return { ...RecordingPresets.HIGH_QUALITY, sampleRate: 16000, numberOfChannels: 1, bitRate: 64000 };
}

/** The name the upload carries, by the file the recorder made. */
export const recordingName = (uri) => (/\.wav$/i.test(uri ?? "") ? "concerns.wav" : "concerns.m4a");

/** What to tell the student for each way the summary request can fail (see the API contract). */
export function voiceErrorMessage(error) {
  switch (error?.status) {
    case 400:
      return "That recording could not be read. Try recording again, or type it out.";
    case 413:
      return "That recording was too long. Keep it under five minutes and try again.";
    case 422:
      return "We did not hear anything to summarize. Try again a little closer to the microphone, or type it out.";
    case 502:
      return "The transcription service did not answer. Try again in a moment, or type it out.";
    case 503:
      return "Talking it through is not available right now. You can type it out instead.";
    default:
      return error?.message || "Something went wrong with that recording. Try again, or type it out.";
  }
}

export const timeLabel = (seconds) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
