import { useEffect, useState } from "react";

export const ROW_MS = 130;

/**
 * The onboarding page's animated reveal: transcript rows stream in one at a time
 * while `streaming` is true. Each step schedules the next from an effect, so the
 * reveal pauses (and keeps its progress) whenever `streaming` goes false.
 *
 * @param {object} options
 * @param {Array<{credits: number}>} options.transcript rows to reveal, in order
 * @param {boolean} options.streaming whether rows should be streaming in
 */
export function useTranscriptReveal({ transcript, streaming }) {
  const [rows, setRows] = useState(0);

  // Stream transcript rows in once the record is pulled.
  useEffect(() => {
    if (!streaming || rows >= transcript.length) return undefined;
    const timer = setTimeout(() => setRows((current) => current + 1), ROW_MS);
    return () => clearTimeout(timer);
  }, [streaming, rows, transcript.length]);

  const shown = transcript.slice(0, rows);
  const credits = shown.reduce((total, entry) => total + entry.credits, 0);
  const transcriptDone = transcript.length > 0 && rows >= transcript.length;

  return { shown, credits, transcriptDone };
}
