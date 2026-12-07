/* Variant builders for the animated nav icons (framer-motion; no animate-ui source). */

const SNAP = { duration: 0 };

/** Variants for a part: it snaps to `rest` when idle and runs `play` over `transition`. */
export function parts(rest, play, transition) {
  return { rest: { ...rest, transition: SNAP }, play: { ...play, transition } };
}

/** A part that bobs along y through `ys` (viewBox units, ending at 0). */
export function bob(ys, duration = 0.6, delay = 0, times) {
  return parts({ y: 0 }, { y: [0, ...ys] }, { duration, delay, ease: "easeInOut", times });
}

/** A part that vanishes at the start and draws back in between fractions `from` and `to` of `run` seconds. */
export function drawIn(from, to, run) {
  return parts(
    { pathLength: 1, opacity: 1 },
    { pathLength: [1, 0, 0, 1, 1], opacity: [1, 0, 0, 1, 1] },
    { duration: run, ease: "easeOut", times: [0, 0.001, from, to, 1] },
  );
}

/** A part that scales about its own centre (or `origin`) there and back. */
export function pulse(scale, duration = 0.5, delay = 0) {
  return parts({ scale: 1 }, { scale: [1, scale, 1] }, { duration, delay, ease: "easeInOut" });
}
