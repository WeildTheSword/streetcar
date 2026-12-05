import { useEffect, useMemo, useRef, useState } from "react";
import { AccessibilityInfo, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { colors } from "../theme";

/* ══ Streetcar wake ═══════════════════════════════════════
   The sign-in logo: a streetcar drawn in ink characters, riding its
   rails under the overhead wire. Ported to React Native from Bencho's
   "ASCII wake" (MIT, bencho.dev/licence). The web original draws a cube
   on a <canvas> and lets the pointer drag a wake through it. Here the
   car is the hand: it stamps heat where its wheels meet the rail and
   where its pole meets the wire, and the wake cools behind it,
   @ to # to + to a dot. A press sends a ring out, like the bell.

   ── A GRID OF NUMBERS, THEN A RAMP ──────────────────────
   Every cell holds one number. The car adds to it along the line it
   moved, so a fast frame leaves no gaps; every frame the whole grid
   cools by the same fraction. The number picks a character off a
   ramp of glyphs, lightest to densest. That is the whole effect —
   a field, then a palette, with characters where a heat map has
   colours.

   ── THE SHIMMER ─────────────────────────────────────────
   A cell that is in the wake picks its glyph with a little noise,
   re-dealt every few frames, so the warm part of the wake flickers
   between neighbouring characters the way a terminal redraw does.
   The cold field never flickers.

   ── WHAT CHANGED IN THE PORT ────────────────────────────
   React Native has no canvas, so each frame is rows of monospace text
   in one <Text>. The resting halftone dot becomes the ramp's lighter
   glyphs, and the lean toward the hand is gone: there is no hover on
   a phone. Bencho's --ink and --fill-on are the app's own colors.ink. */

/* lightest to densest; the first is always a blank */
export const RAMPS = {
  Classic: [" ", ".", ":", "-", "=", "+", "*", "#", "%", "@"],
  Blocks: [" ", "·", "░", "▒", "▓", "█"],
  Dots: [" ", "·", "•", "●"],
  Binary: [" ", ".", ":", "0", "1"],
};

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/* where the four wheels sit along the car: two trucks of two */
const WHEELS = [0.14, 0.27, 0.73, 0.86];

/* the face is the system's own monospace — nothing downloaded */
const MONO = Platform.select({ ios: "Menlo", android: "monospace", default: "monospace" });
/* Menlo's advance is 0.602 of its size; rows sit at the size itself */
const ADVANCE = 0.602;

/* below this much heat a cell is the field */
const COLD = 0.04;
/* where the rail runs, as a share of the block's height */
const RAIL = 0.9;
/* how long a press's ring takes to spread and fade, s */
const RING_S = 2.2;
/* a frame every 33 ms: smooth on a phone, and half the work of 60 */
const FRAME_MS = 33;

/* ── the shape: a streetcar, side on ──────────────────────────
   Returns how dense the ink is at (x, y), 0 to 1, in points from the
   block's top left. H is the block's height and L the car's length,
   so it all scales with the character size. The car is a New Orleans
   Perley Thomas in outline: an arched clerestory roof, a letter board
   over a row of open windows, a belt rail, a full lower panel, and
   rounded ends. It is lit like the cube: the roof in half light, the
   body fuller, the lower panel darkest, and the windows left empty so
   they read as glass, with a crisp outline where body meets air. */
function scene(x, y, carX, H, L, cw, ch) {
  const wireY = 0.05 * H;
  const railY = RAIL * H;
  const r = 0.06 * H; /* wheel radius */
  const wheelY = railY - ch * 0.55 - r;
  const roofTop = 0.19 * H;
  const bodyTop = 0.29 * H;
  const bodyBottom = wheelY - r * 0.3;
  const u = x - carX; /* along the car, 0 at its back */

  /* the headlight, standing just proud of the car's nose */
  /* distances are compared squared: scene() runs once per cell per frame */
  const hx = x - (carX + L + cw * 0.6), hy = y - 0.68 * H;
  if (hx * hx + hy * hy < ch * ch * 0.25) return 1;

  /* the wheels: two trucks of two, sitting on the rail */
  const wy = y - wheelY;
  for (let w = 0; w < WHEELS.length; w++) {
    const wx = u - WHEELS[w] * L;
    if (wx * wx + wy * wy < r * r) return 0.95;
  }

  /* the trolley pole: from the roof near the back, trailing up to the
     wire, the way a pole leans away from the way the car is going.
     Half a row thick, so the diagonal reads as one unbroken line. */
  const px0 = carX + 0.32 * L, py0 = roofTop;
  const px1 = carX + 0.02 * L, py1 = wireY;
  const vx = px1 - px0, vy = py1 - py0;
  const along = clamp(((x - px0) * vx + (y - py0) * vy) / (vx * vx + vy * vy), 0, 1);
  if (Math.hypot(x - (px0 + along * vx), y - (py0 + along * vy)) < ch * 0.5) return 0.9;

  /* the radius the body's upper ends round over (see inBody) */
  const rr = ch * 1.4;
  if (inBody(u, y, L, bodyTop, bodyBottom, rr)) {
    /* the outline: a cell whose neighbour across a half cell is outside */
    const edge =
      !inBody(u, y - ch * 0.6, L, bodyTop, bodyBottom, rr) ||
      !inBody(u, y + ch * 0.6, L, bodyTop, bodyBottom, rr) ||
      u < cw * 0.9 ||
      L - u < cw * 0.9;
    if (edge) return 1;
    /* the letter board over the windows */
    if (y < 0.35 * H) return 0.45;
    /* eight windows, open: glass reads as nothing at all */
    if (y >= 0.37 * H && y <= 0.56 * H) {
      for (let k = 0; k < 8; k++) {
        const w0 = L * (0.05 + k * 0.115);
        if (u >= w0 && u <= w0 + L * 0.08) return 0;
      }
      return 0.7;
    }
    /* the belt rail under the windows, then the lower panel */
    if (y < 0.62 * H) return 1;
    return 0.86;
  }

  /* the clerestory roof, arched: narrower the higher it goes */
  if (y >= roofTop && y < bodyTop) {
    const inset = ((bodyTop - y) / (bodyTop - roofTop)) * 0.12 * L + 0.04 * L;
    if (u >= inset && u <= L - inset) return 0.55;
  }

  /* the rails, and the ties under them every few characters */
  if (Math.abs(y - railY) < ch * 0.55) return 0.92;
  if (y > railY + ch * 0.6 && y < railY + ch * 1.6 && ((x % 18) + 18) % 18 < 6) return 0.5;

  /* the overhead wire, faint */
  if (Math.abs(y - wireY) < ch * 0.55) return 0.32;

  return 0;
}

/* the ends round over at the top: a point is inside the body only if
   it clears a corner of radius rr at each upper end */
function inBody(u, y, L, bodyTop, bodyBottom, rr) {
  if (u < 0 || u > L || y < bodyTop || y > bodyBottom) return false;
  if (y >= bodyTop + rr) return true;
  const cx = u < rr ? rr : u > L - rr ? L - rr : u;
  const dx = u - cx, dy = y - (bodyTop + rr);
  return dx * dx + dy * dy <= rr * rr;
}

/* where the car stands at time t: in from the left, easing to a stop
   at its stop in the middle of the block, then pulling away and off to
   the right, and round once more. f(p) = p + sin(2πp)/2π has no speed
   at all at p = ½, where it puts the car dead centre, and twice the
   average at the ends, so it arrives at speed and leaves the same way. */
function carAt(t, width, L, cw, period) {
  const span = width + L + cw * 8;
  const p = (t / period) % 1;
  const f = p + Math.sin(2 * Math.PI * p) / (2 * Math.PI);
  return f * span - L - cw * 4;
}

/* the rings, as a band that passes rather than heat that stays:
   a press leaves nothing behind it, only the wave going out */
function ringBands(rings) {
  return rings.map((ring) => {
    /* slow and smooth: it eases out as it spreads, a soft wide band
       that fades over its whole life rather than snapping off */
    const p = ring.t / RING_S;
    const e = 1 - Math.pow(1 - p, 3);
    return { x: ring.x, y: ring.y, R: 8 + e * 260, amp: 0.6 * (1 - p) * (1 - p) * Math.min(1, p * 6) };
  });
}

/** One frame of the logo, as `rows` strings of `cols` characters. */
export function drawStreetcar({ cols, rows, size, carX, heat = null, rings = [], deal = 0, glyphs = "Classic" }) {
  const cw = size * ADVANCE;
  const ch = size;
  const H = rows * ch;
  const L = H * 1.3;
  const ramp = RAMPS[glyphs] ?? RAMPS.Classic;
  const top = ramp.length - 1;
  const bands = ringBands(rings);
  const lines = [];
  for (let j = 0; j < rows; j++) {
    const y = (j + 0.5) * ch;
    let line = "";
    for (let i = 0; i < cols; i++) {
      const x = (i + 0.5) * cw;
      const k = j * cols + i;
      const m = scene(x, y, carX, H, L, cw, ch);
      let h = heat ? heat[k] : 0;
      for (const band of bands) {
        /* a wide band, so the ring is a soft swell rather than a line */
        const d = (Math.hypot(x - band.x, y - band.y) - band.R) / 24;
        if (d > -2.5 && d < 2.5) h += band.amp * Math.exp(-d * d);
      }
      if (m <= 0 && h <= COLD) {
        line += ramp[0];
        continue;
      }
      /* the wake writes on top of the shape: heat takes a cell from
         its own density toward the densest glyph */
      const v = Math.min(1, m + Math.min(1, h) * (1 - m));
      /* the warm part shimmers, the cold field holds still */
      let u = v * top + 0.5;
      if (h > COLD) u += (hash(k, deal) - 0.5) * 1.6 * Math.min(1, h * 2);
      line += ramp[clamp(Math.floor(u), 1, top)];
    }
    lines.push(line);
  }
  return lines;
}

/* heat dropped on the grid in a soft round at a point */
function stamp(heat, cols, rows, cw, ch, x, y, rad, amt) {
  const c0 = Math.max(0, Math.floor((x - rad) / cw));
  const c1 = Math.min(cols - 1, Math.ceil((x + rad) / cw));
  const r0 = Math.max(0, Math.floor((y - rad) / ch));
  const r1 = Math.min(rows - 1, Math.ceil((y + rad) / ch));
  const R2 = rad * rad;
  for (let j = r0; j <= r1; j++) {
    const dy = (j + 0.5) * ch - y;
    for (let i = c0; i <= c1; i++) {
      const dx = (i + 0.5) * cw - x;
      const q = (dx * dx + dy * dy) / R2;
      if (q >= 1) continue;
      const t = 1 - q;
      const k = j * cols + i;
      heat[k] = Math.min(1, heat[k] + amt * t * t);
    }
  }
}

/** The animated streetcar logo for the sign-in screen. */
export function StreetcarWake({
  /* how big a character is, pt */
  size = 8,
  /* how many rows of characters tall the block is */
  rows = 17,
  /* seconds for the car to come in, stop, leave, and come round again */
  period = 8,
  /* seconds for the wake to cool */
  trail = 1.2,
  /* the ramp of glyphs */
  glyphs = "Classic",
  /* whether a press rings the bell; off where the press means something else */
  ringOnPress = true,
  /* stop drawing, keeping the last frame: for a screen that is covered.
     Each frame is a fresh block of text to lay out, and that layout runs
     on the UI thread, where it would take frames from other animations. */
  paused = false,
}) {
  const [width, setWidth] = useState(null);
  /* null until the system says whether to hold still */
  const [reduceMotion, setReduceMotion] = useState(null);
  /* one string per frame: an identical frame is the same string, and
     React skips the render */
  const [text, setText] = useState("");
  const st = useRef({ heat: new Float32Array(0), rings: [], t: 0, deal: 0, tick: 0, last: NaN });

  const cw = size * ADVANCE;
  const ch = size;
  /* one column spare, so a rounding up in layout cannot wrap a row */
  const cols = width ? Math.max(20, Math.floor(width / cw) - 1) : 60;

  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((on) => alive && setReduceMotion(on))
      .catch(() => alive && setReduceMotion(false));
    const sub = AccessibilityInfo.addEventListener?.("reduceMotionChanged", setReduceMotion);
    return () => {
      alive = false;
      sub?.remove?.();
    };
  }, []);

  useEffect(() => {
    if (reduceMotion === null || paused) return undefined;
    const s = st.current;
    const H = rows * ch;
    const L = H * 1.3;
    const blockW = cols * cw;
    s.heat = new Float32Array(cols * rows);
    s.last = NaN;

    /* holding still is drawn once, below, with no loop at all */
    if (reduceMotion) return undefined;

    const step = () => {
      const dt = FRAME_MS / 1000;
      s.t += dt;
      /* the cooling: the same fraction off every cell, so a trail
         of seconds T is down to a twentieth after T */
      const keep = Math.exp((-dt * 3) / Math.max(0.1, trail));
      for (let k = 0; k < s.heat.length; k++) {
        const h = s.heat[k] * keep;
        s.heat[k] = h < 0.003 ? 0 : h;
      }
      s.rings = s.rings.filter((ring) => (ring.t += dt) < RING_S);
      s.tick += dt;
      if (s.tick > 0.07) {
        s.tick = 0;
        s.deal++;
      }

      const carX = carAt(s.t, blockW, L, cw, period);
      /* back round to the left: nothing is stamped across the jump */
      const from = Number.isNaN(s.last) || carX < s.last ? carX : s.last;
      /* the car stamps along the whole line since its last frame, so
         its wake is one stroke whatever the frame rate */
      const n = Math.max(1, Math.ceil((carX - from) / (cw * 0.5)));
      for (let q = 1; q <= n; q++) {
        const x = from + ((carX - from) * q) / n;
        /* each stamp is worth the ground it covers, so a car that is
           barely moving does not pile heat up in one spot */
        const share = (carX - from) / n / (cw * 0.5);
        /* sparks where the wheels meet the rail */
        for (const f of WHEELS) {
          stamp(s.heat, cols, rows, cw, ch, x + f * L, RAIL * H - ch * 0.6, ch * 0.9, 0.22 * share);
        }
        /* and where the pole's shoe runs along the wire */
        stamp(s.heat, cols, rows, cw, ch, x + 0.02 * L, 0.05 * H, ch * 0.9, 0.3 * share);
      }
      s.last = carX;
      setText(drawStreetcar({ cols, rows, size, glyphs, carX, heat: s.heat, rings: s.rings, deal: s.deal }).join("\n"));
    };
    step();
    const timer = setInterval(step, FRAME_MS);
    return () => clearInterval(timer);
  }, [reduceMotion, paused, cols, rows, size, cw, ch, period, trail, glyphs]);

  /* holding still: the car stands in the middle of the line, cold */
  const stillLines = useMemo(
    () =>
      reduceMotion
        ? drawStreetcar({ cols, rows, size, glyphs, carX: (cols * cw - rows * ch * 1.3) / 2 })
        : null,
    [reduceMotion, cols, rows, size, glyphs, cw, ch],
  );

  /* without the bell it is a plain view, so a press passes through to
     whatever holds it */
  const Block = ringOnPress ? Pressable : View;
  return (
    <Block
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      /* a press sends a ring out from where it landed: the bell */
      onPressIn={
        ringOnPress
          ? (e) => {
              if (reduceMotion) return;
              st.current.rings.push({ x: e.nativeEvent.locationX, y: e.nativeEvent.locationY, t: 0 });
            }
          : undefined
      }
      /* inside something pressable it is decoration, not a stop of its own */
      accessible={ringOnPress}
      importantForAccessibility={ringOnPress ? "auto" : "no-hide-descendants"}
      accessibilityRole="image"
      accessibilityLabel="Streetcar logo: a streetcar drawn in characters, riding its tracks under the wire"
      style={[styles.block, { height: rows * ch }]}
    >
      <Text
        testID="streetcar-rows"
        allowFontScaling={false}
        style={[styles.rows, { fontSize: size, lineHeight: ch }]}
      >
        {stillLines ? stillLines.join("\n") : text}
      </Text>
    </Block>
  );
}

/* a stable 0..1 per cell per deal, so the shimmer is noise that
   holds for a few frames rather than flicker every frame */
function hash(k, n) {
  let h = (k * 374761393 + n * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const styles = StyleSheet.create({
  block: { alignSelf: "stretch", overflow: "hidden" },
  rows: { fontFamily: MONO, color: colors.ink, letterSpacing: 0 },
});
