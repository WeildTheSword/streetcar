/* ══ The page turning ═════════════════════════════════════
   On signing in (SCRUM-172) the signed-out page turns like a page in a
   book. Since SCRUM-197 it is lifted by its bottom right corner, where the
   pull tag hangs: the corner peels up and over along a fold line square to
   the page's diagonal, the fold sweeping to the top left corner as the
   streetcar drives off pulling the string, the next page showing where the
   page was. Pure geometry, so it can be tested without a browser. */

/* where the string is tied to the streetcar: the back of its body, low
   down, as fractions of the streetcar picture (streetcar-wordcar.png) */
export const HITCH = [0.865, 0.6];

/* the part of the polygon `poly` on one side of the line x . n = at, found by clipping each edge against it */
function clipSide(poly, n, at, keepAbove) {
  const side = (p) => (keepAbove ? 1 : -1) * (p[0] * n[0] + p[1] * n[1] - at);
  const out = [];
  poly.forEach((p, i) => {
    const q = poly[(i + 1) % poly.length];
    const [dp, dq] = [side(p), side(q)];
    if (dp >= 0) out.push(p);
    if ((dp > 0 && dq < 0) || (dp < 0 && dq > 0)) {
      const k = dp / (dp - dq);
      out.push([p[0] + k * (q[0] - p[0]), p[1] + k * (q[1] - p[1])]);
    }
  });
  return out;
}

/** `p` mirrored in the line x . n = at. */
export function mirror(p, n, at) {
  const d = 2 * (p[0] * n[0] + p[1] * n[1] - at);
  return [p[0] - d * n[0], p[1] - d * n[1]];
}

/**
 * The fold of a W by H page, `t` (0 to 1) of the way through the turn. The
 * fold line is square to the diagonal from the top left to the bottom right
 * corner, at `at` along it (the diagonal's length at the start, 0 at the
 * end). `flat` is the part of the page still lying flat, `flap` the corner
 * folded over onto it (both as lists of [x, y] points), `n` the unit
 * direction of the diagonal.
 */
export function cornerFold(W, H, t) {
  const size = Math.hypot(W, H);
  const n = [W / size, H / size];
  const at = size * (1 - t);
  const page = [[0, 0], [W, 0], [W, H], [0, H]];
  if (t <= 0) return { n, at, flat: page, flap: [] };
  const flat = clipSide(page, n, at, false);
  const lifted = clipSide(page, n, at, true);
  const flap = lifted.length < 3 ? [] : lifted.map((p) => mirror(p, n, at));
  return { n, at, flat, flap };
}

/**
 * The string from `from` to `to` as an SVG path, hanging `sag` px off the
 * straight line at its middle, on the lower side of it (a thread is never
 * quite straight, and a slack one belly out below the line between its
 * ends, which for a steep line is to the side).
 */
export function stringPath([x1, y1], [x2, y2], sag = 0) {
  const [dx, dy] = [x2 - x1, y2 - y1];
  const length = Math.hypot(dx, dy) || 1;
  /* the unit normal to the line that points down the screen */
  const flip = dx < 0 ? -1 : 1;
  const [nx, ny] = [(-dy / length) * flip, (dx / length) * flip];
  const cx = (x1 + x2) / 2 + 2 * sag * nx;
  const cy = (y1 + y2) / 2 + 2 * sag * ny;
  return `M ${x1.toFixed(1)} ${y1.toFixed(1)} Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}`;
}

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
