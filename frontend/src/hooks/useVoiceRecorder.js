import { useCallback, useEffect, useRef, useState } from "react";

/** The longest a recording may run: five minutes, under the server's 10 MB limit once it is a 16 kHz WAV. */
export const MAX_RECORDING_SECONDS = 300;

export const MIC_DENIED =
  "Microphone access is blocked. Allow it for this site in your browser settings, or type your concerns instead.";
export const MIC_UNAVAILABLE = "We could not reach a microphone. Type your concerns instead.";

/**
 * Records from the microphone with MediaRecorder (SCRUM-201). `start` asks for the microphone and starts a
 * live timer; `stop`, or reaching five minutes, ends it and hands the recording (a Blob) to `onRecorded`.
 * The microphone is released as soon as recording stops or the component goes away.
 */
export function useVoiceRecorder(onRecorded) {
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [error, setError] = useState("");
  const recorder = useRef(null);
  const stream = useRef(null);
  const timer = useRef(null);
  const handler = useRef(onRecorded);

  useEffect(() => {
    handler.current = onRecorded;
  }, [onRecorded]);

  const release = useCallback(() => {
    clearInterval(timer.current);
    timer.current = null;
    stream.current?.getTracks().forEach((track) => track.stop());
    stream.current = null;
  }, []);

  const stop = useCallback(() => {
    if (recorder.current && recorder.current.state !== "inactive") recorder.current.stop();
  }, []);

  const start = useCallback(async () => {
    setError("");
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setError(MIC_UNAVAILABLE);
      return;
    }
    try {
      stream.current = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (failure) {
      setError(failure?.name === "NotAllowedError" || failure?.name === "SecurityError" ? MIC_DENIED : MIC_UNAVAILABLE);
      return;
    }
    const chunks = [];
    const next = new MediaRecorder(stream.current);
    next.ondataavailable = (event) => {
      if (event.data && event.data.size > 0) chunks.push(event.data);
    };
    next.onstop = () => {
      release();
      recorder.current = null;
      setRecording(false);
      handler.current?.(new Blob(chunks, { type: next.mimeType || "audio/webm" }));
    };
    recorder.current = next;
    next.start(1000);
    const startedAt = Date.now();
    setSeconds(0);
    setRecording(true);
    timer.current = setInterval(() => {
      const elapsed = Math.floor((Date.now() - startedAt) / 1000);
      setSeconds(Math.min(elapsed, MAX_RECORDING_SECONDS));
      if (elapsed >= MAX_RECORDING_SECONDS) stop();
    }, 250);
  }, [release, stop]);

  // Leaving the page mid-recording drops the recording and frees the microphone; nothing is sent.
  useEffect(
    () => () => {
      if (recorder.current) {
        recorder.current.onstop = null;
        if (recorder.current.state !== "inactive") recorder.current.stop();
      }
      release();
    },
    [release],
  );

  return { recording, seconds, error, start, stop };
}

/** Seconds as m:ss, for the live timer. */
export const clock = (total) => `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
