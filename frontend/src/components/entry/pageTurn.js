/* ══ The page turning ═════════════════════════════════════
   On signing in (SCRUM-172) the signed-out page turns like a page in a
   book, pulled from its right edge: a thin string runs straight across from
   the back of the streetcar to a grommet near that edge, and as the
   streetcar drives off to the left it pulls the edge over after it, the
   next page showing where the page was.

   The paper bends as real paper does. Left of `xb` it lies flat; past it,
   it rolls up round a cylinder of radius R (lifting off the next page,
   turning over at the top) and then lies flat again, face down, back toward
   the left. Measured along the paper, `s` past the bend, it shows at x =
   curlX(xb, R, s) on the screen. `xb` sweeps from the right edge to past the
   left one. Pure geometry, so it can be tested without a browser. */

/* where the string is tied to the streetcar: the back of its body, low
   down, as fractions of the streetcar picture (streetcar-wordcar.png) */
export const HITCH = [0.865, 0.6];

/** Where the paper `s` past the bend shows on the screen, for a bend at `xb` of radius `R`. */
export function curlX(xb, R, s) {
  if (s <= 0) return xb + s;
  if (s <= Math.PI * R) return xb + R * Math.sin(s / R);
  return xb - (s - Math.PI * R);
}

/**
 * The curl of a W wide page with its bend at `xb`: how much paper is past
 * the bend (`past`), how much of that still faces up (`facing`, the rising
 * side of the roll), and where the page's right edge shows (`edge`).
 */
export function curlAt(W, R, xb) {
  const past = Math.max(0, W - xb);
  return { past, facing: Math.min(past, (Math.PI * R) / 2), edge: curlX(xb, R, past) };
}

/* the back of the paper, lit from the front: darkest where it faces sideways at the top of the roll */
const BACK = [246, 244, 239];
const lit = (k) => `rgb(${BACK.map((c) => Math.round(c * k)).join(",")})`;

/**
 * The back of the paper where it shows, face down: from `from` to `to` on
 * the screen, and its shading as a CSS gradient across a page of any width,
 * in px from the left. Null while none of the back shows yet.
 */
export function backAt(W, R, xb) {
  const { past } = curlAt(W, R, xb);
  if (past <= (Math.PI * R) / 2) return null;
  const top = xb + R;
  const from = curlX(xb, R, past);
  const stops = [];
  /* the flat part, face down, a little lighter toward its far edge */
  if (past > Math.PI * R) stops.push(`${lit(1)} ${from.toFixed(1)}px`, `${lit(0.97)} ${xb.toFixed(1)}px`);
  /* round the roll, from the top of the turn back up to where it faces sideways */
  for (let i = 0; i <= 6; i++) {
    const phi = Math.PI - (i / 6) * (Math.PI / 2);
    const s = phi * R;
    if (s > past) continue;
    stops.push(`${lit(0.62 + 0.38 * Math.abs(Math.cos(phi)))} ${curlX(xb, R, s).toFixed(1)}px`);
  }
  return { from, to: top, gradient: `linear-gradient(to right, ${stops.join(", ")})` };
}

/**
 * The string from `from` to `to` as an SVG path, hanging `sag` px below the
 * straight line at its middle (a thread is never quite straight).
 */
export const stringPath = ([x1, y1], [x2, y2], sag = 0) =>
  `M ${x1.toFixed(1)} ${y1.toFixed(1)} Q ${((x1 + x2) / 2).toFixed(1)} ${((y1 + y2) / 2 + 2 * sag).toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}`;

/**
 * How far the string hangs at time `t` of the turn: its droop while still,
 * pulled taut by `taut`, with a small twang as it snaps tight.
 */
export function sagAt(t, rest, taut) {
  if (t <= 0) return rest;
  if (t < taut) return rest * (1 - t / taut);
  const after = (t - taut) / taut;
  return -rest * 0.35 * Math.exp(-3 * after) * Math.sin(after * Math.PI * 3);
}

/** Smooth in and out, as a page lifted and let go. */
export const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
