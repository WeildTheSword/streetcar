/* ══ Dawn's eyes ══════════════════════════════════════════
   The maths behind Dawn, the guide (SCRUM-162), ported from Michael's Watcher
   reference. Kept free of React so it can be tested on its own; the
   phone has the same file at mobile/src/components/dawn/eyes.js.

   The eyes are worked out on a sphere whatever the body is; the body (a
   rounded Cube) is only the outline they are clipped to. Where the face
   points is { x, y }, in fractions of the radius: 0, 0 faces forward, +x
   turns toward the right of the screen, +y looks down.

   Nothing here listens to a finger or a cursor: what she looks at comes from
   the director below, a script of glances and blinks. */

/* the ball's radius, in the 100-unit viewBox */
export const R = 50;
/* Slant: two rounded rectangles, the same size as each other; any difference in size is depth */
export const EYE = { w: 9, h: 15, r: 4.5 };
/* half the gap between the eyes, as a fraction of the radius */
export const GAP = 0.19;
/* how far a look to a corner tilts the pair, in degrees at the rim */
export const TILT = 64;
/* the body Dawn wears */
export const CUBE = "M30 6 H70 A24 24 0 0 1 94 30 V70 A24 24 0 0 1 70 94 H30 A24 24 0 0 1 6 70 V30 A24 24 0 0 1 30 6 Z";

/* the spring's stiffness, and how long a blink lasts */
const K = 0.06;
const BLINK_MS = 160;
/* typing: ms a key, plus up to this much at random */
export const KEY_MS = 38;
export const KEY_JITTER_MS = 30;

export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/** The spring's damping for a bounce of 0..100: more bounce, less damping. */
export const damping = (bounce) => 0.34 - (clamp(bounce, 0, 100) / 100) * 0.22;

/** A fresh face state: facing forward, still. */
export const restingFace = () => ({ x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0 });

/** Moves the face `t` one step toward its target. `dt` is in 60ths of a second. */
export function springStep(t, dt, bounce) {
  const step = clamp(dt, 0, 2.5);
  const d = damping(bounce);
  t.vx += ((t.tx - t.x) * K - t.vx * d) * step;
  t.vy += ((t.ty - t.y) * K - t.vy * d) * step;
  t.x += t.vx * step;
  t.y += t.vy * step;
  return t;
}

/** How open the eyes are `since` ms into a blink: 1 open, 0.1 at the bottom. */
export function lidAt(since) {
  if (!(since >= 0) || since >= BLINK_MS) return 1;
  return 1 - 0.9 * Math.sin((since / BLINK_MS) * Math.PI);
}

const as = (v) => Math.asin(clamp(v, -0.92, 0.92));

/**
 * The two eyes for a face pointing at x, y with the lids at `lid`: for each,
 * where its centre sits in the viewBox, its width, height and corner radius
 * (the size written as size, never as a scale), the pair's tilt in degrees,
 * and its opacity (0 once it has turned past the rim).
 */
export function eyePair(x, y, lid = 1, eye = EYE) {
  const yaw = as(x);
  const pitch = -as(y);
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  const cp = Math.cos(pitch);
  const sp = Math.sin(pitch);
  /* the pair leans on a diagonal look */
  const tilt = TILT * x * y;
  return [-GAP, GAP].map((x0) => {
    const z0 = Math.sqrt(1 - x0 * x0);
    const x1 = x0 * cy + z0 * sy;
    const z1 = -x0 * sy + z0 * cy;
    const y2 = -z1 * sp;
    const z2 = z1 * cp;
    const near = clamp(z2, 0, 1);
    const k = 0.45 + 0.55 * near;
    const w = eye.w * k * (0.7 + 0.3 * near);
    const h = Math.max(0.6, eye.h * k * lid);
    return {
      cx: 50 + x1 * R,
      cy: 50 + y2 * R,
      w,
      h,
      r: Math.min(eye.r, w / 2, h / 2),
      tilt,
      opacity: z2 < 0.05 ? 0 : 1,
    };
  });
}

/* the script's timings, ms */
const BLINK_EVERY = 2000;
const BLINK_SPREAD = 700;
const IDLE_EVERY = 5000;
const IDLE_HOLD = 900;
const SETTLE_MS = 280;
const SETTLE_DIP = 0.16;
const GLANCE_HOLD = 1500;

/**
 * Dawn's script. Instead of following a finger or a cursor, her eyes run on
 * this: a blink every couple of seconds; every five seconds an idle glance in a
 * random direction, held, then back to centre; and when she starts a new line,
 * a little settle (a dip of the eyes and back) followed, if the line is about
 * something on screen, by a glance toward it, held, then back.
 *
 * `frame(now)` gives the face's target and the lids for that moment;
 * `say(now, toward)` starts a new line, `toward` being a direction { x, y }
 * (any length; it is scaled to `follow`) or null.
 */
export function createDirector({ follow = 60, random = Math.random } = {}) {
  const reach = clamp(follow, 0, 100) / 100;
  let started = false;
  let nextBlink = 0;
  let blinkAt = -Infinity;
  let nextIdle = 0;
  let idle = null;
  let settleUntil = -Infinity;
  let glance = null;

  const begin = (now) => {
    started = true;
    nextBlink = now + BLINK_EVERY + random() * BLINK_SPREAD;
    nextIdle = now + IDLE_EVERY;
  };

  return {
    say(now, toward) {
      if (!started) begin(now);
      settleUntil = now + SETTLE_MS;
      idle = null;
      nextIdle = now + IDLE_EVERY;
      glance = null;
      if (toward && (toward.x || toward.y)) {
        const length = Math.hypot(toward.x, toward.y);
        glance = { x: (toward.x / length) * reach, y: (toward.y / length) * reach, until: settleUntil + GLANCE_HOLD };
      }
    },
    frame(now) {
      if (!started) begin(now);
      if (now >= nextBlink) {
        blinkAt = now;
        nextBlink = now + BLINK_EVERY + random() * BLINK_SPREAD;
      }
      const lid = lidAt(now - blinkAt);

      if (now < settleUntil) return { tx: 0, ty: SETTLE_DIP, lid };
      if (glance && now < glance.until) return { tx: glance.x, ty: glance.y, lid };
      glance = null;
      if (idle && now < idle.until) return { tx: idle.x, ty: idle.y, lid };
      idle = null;
      if (now >= nextIdle) {
        const a = random() * Math.PI * 2;
        const far = 0.45 + random() * 0.25;
        idle = { x: Math.cos(a) * far, y: Math.sin(a) * far, until: now + IDLE_HOLD };
        nextIdle = now + IDLE_EVERY;
        return { tx: idle.x, ty: idle.y, lid };
      }
      return { tx: 0, ty: 0, lid };
    },
  };
}

/** The ms to wait before typing the next letter of a line. */
export const keyDelay = (random = Math.random) => KEY_MS + random() * KEY_JITTER_MS;
