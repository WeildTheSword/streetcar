/* ══ The page turning ═════════════════════════════════════
   On signing in (SCRUM-172) the signed-out page turns like a page in a
   book, pulled from its right edge: a string runs straight across from the
   back of the streetcar to a pull tag on that edge, and as the streetcar
   drives off to the left it pulls the edge over after it, the next page
   showing where the page was.

   The fold is a straight up-and-down line `a` in from the right edge. What
   lies right of it is cut from the page; the folded flap is that same strip
   mirrored across the line, drawn on top as the back of the paper, so the
   page's right edge (and its tag) is at W - 2a. The string keeps its length,
   so the streetcar has gone 2a to the left. Pure geometry, so it can be
   tested without a browser. */

/* where the string is tied to the streetcar: the back of its body, low
   down, as fractions of the streetcar picture (streetcar-wordcar.png) */
export const HITCH = [0.865, 0.6];

/**
 * The page still showing and the flap folded over it, for a W × H page with
 * the fold `a` in from its right edge, and `edge`, where the page's right
 * edge has been pulled to.
 */
export function turnAt(W, H, a) {
  const fold = Math.min(Math.max(W - a, 0), W);
  const page = fold <= 0 ? [] : [[0, 0], [fold, 0], [fold, H], [0, H]];
  const width = W - fold;
  const flap = width <= 0 ? [] : [[fold - width, 0], [fold, 0], [fold, H], [fold - width, H]];
  return { page, flap, edge: fold - width };
}

/**
 * The back of the folded flap: shaded where it bends at the fold, lighter
 * toward its edge. `a` is how far in the fold is; the gradient runs right to
 * left across the whole W wide page, in px from its right edge.
 */
export const flapShade = (a) =>
  `linear-gradient(to left, #d8d6cf ${a.toFixed(1)}px, #f2f1ec ${(a * 1.22).toFixed(1)}px, #fbfaf7 ${(2 * a).toFixed(1)}px)`;

/** A straight line from `from` to `to` as an SVG path. */
export const stringPath = ([x1, y1], [x2, y2]) => `M ${x1.toFixed(1)} ${y1.toFixed(1)} L ${x2.toFixed(1)} ${y2.toFixed(1)}`;

/** A polygon as a CSS clip-path. */
export const polygon = (points) =>
  points.length ? `polygon(${points.map(([x, y]) => `${x.toFixed(1)}px ${y.toFixed(1)}px`).join(", ")})` : "polygon(0 0, 0 0, 0 0)";

/** Smooth in and out, as a page lifted and let go. */
export const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
