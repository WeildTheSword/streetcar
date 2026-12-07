/* ══ The page turning ═════════════════════════════════════
   On signing in (SCRUM-172) the signed-out page turns like a page in a
   book: its bottom-right corner lifts and folds over toward the top-left
   until the whole page has gone, the app's ground showing where it was.

   The fold is a straight line across the corner, moving parallel to itself:
   it meets the bottom edge `a` in from the right and the right edge `b` up
   from the bottom, with a = s·W and b = s·H·RISE as `s` grows. What lies past
   the line is cut from the page; the folded flap is that same region mirrored
   across the line, drawn on top as the back of the paper. Pure geometry, so
   it can be tested without a browser. */

/* how far up the right edge the fold meets, against along the bottom: under
   1 the corner lifts more along the bottom, as a hand turning a page does */
export const RISE = 0.75;
/* `s` at which the fold has passed the top-left corner: W/a + H/b = 1 */
export const END_S = 1 + 1 / RISE + 0.08;

const fold = (W, H, s) => {
  const a = Math.max(s * W, 1e-6);
  const b = Math.max(s * H * RISE, 1e-6);
  /* f(p) > 0 past the fold; n is the line's normal */
  const n = [1 / a, 1 / b];
  const c = 1 - W / a - H / b;
  return { n, f: ([x, y]) => n[0] * x + n[1] * y + c };
};

/* the part of `poly` where keep(f) holds, clipped at the line (Sutherland–Hodgman) */
function clip(poly, f, keepPast) {
  const inside = (p) => (keepPast ? f(p) >= 0 : f(p) <= 0);
  const out = [];
  poly.forEach((p, i) => {
    const q = poly[(i + 1) % poly.length];
    const pin = inside(p);
    const qin = inside(q);
    if (pin) out.push(p);
    if (pin !== qin) {
      const t = f(p) / (f(p) - f(q));
      out.push([p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1])]);
    }
  });
  return out;
}

/** The page still showing, and the flap folded over it, at fold position `s`, for a W × H page. */
export function turnAt(W, H, s) {
  const page = [[0, 0], [W, 0], [W, H], [0, H]];
  if (s <= 0) return { page, flap: [], angle: 0 };
  const { n, f } = fold(W, H, s);
  const nn = n[0] * n[0] + n[1] * n[1];
  const mirror = (p) => {
    const k = (2 * f(p)) / nn;
    return [p[0] - k * n[0], p[1] - k * n[1]];
  };
  /* the back of the paper shades from the fold toward its tip, up and left */
  const len = Math.sqrt(nn);
  const angle = (Math.atan2(-n[0] / len, n[1] / len) * 180) / Math.PI;
  return { page: clip(page, f, false), flap: clip(page, f, true).map(mirror), angle };
}

/** A polygon as a CSS clip-path. */
export const polygon = (points) =>
  points.length ? `polygon(${points.map(([x, y]) => `${x.toFixed(1)}px ${y.toFixed(1)}px`).join(", ")})` : "polygon(0 0, 0 0, 0 0)";

/** Smooth in and out, as a page lifted and let go. */
export const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
