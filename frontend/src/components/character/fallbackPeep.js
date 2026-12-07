import { PEEP_IDS } from "./palette";

/** A stable number for a string, so the same person always lands on the same drawing. */
function hash(text) {
  let h = 0;
  for (const ch of String(text)) h = (h * 31 + ch.codePointAt(0)) >>> 0;
  return h;
}

/** The drawing for someone who made none: chosen from their id, or their name without one. */
export function fallbackPeep(id, name) {
  return PEEP_IDS[hash(id ?? name ?? "") % PEEP_IDS.length];
}
