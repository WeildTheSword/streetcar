import { useEffect, useState } from "react";

export const ROW_MS = 130;
export const STAGE_MS = 600;

/** The onboarding's animated reveal, as frontend/src/hooks/useTranscriptReveal.js:
 *  transcript rows stream in one at a time while `streaming` is true, then the
 *  scan steps through `stageCount` stages while `scanning` is true. Each step
 *  schedules the next, so the reveal keeps its progress when a flag goes false. */
export function useTranscriptReveal({ transcript, streaming, scanning, stageCount }) {
  const [rows, setRows] = useState(0);
  const [stage, setStage] = useState(0);

  useEffect(() => {
    if (!streaming || rows >= transcript.length) return undefined;
    const timer = setTimeout(() => setRows((current) => current + 1), ROW_MS);
    return () => clearTimeout(timer);
  }, [streaming, rows, transcript.length]);

  useEffect(() => {
    if (!scanning || stage >= stageCount) return undefined;
    const timer = setTimeout(() => setStage((current) => current + 1), STAGE_MS);
    return () => clearTimeout(timer);
  }, [scanning, stage, stageCount]);

  const shown = transcript.slice(0, rows);
  const credits = shown.reduce((total, entry) => total + entry.credits, 0);
  return {
    shown,
    credits,
    transcriptDone: transcript.length > 0 && rows >= transcript.length,
    stage,
    scanComplete: stage >= stageCount,
  };
}
