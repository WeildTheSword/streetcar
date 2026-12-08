/* ══ The phone's opening, as one timeline ══════════════════
   The Streetcar phone app opens on two beats (SCRUM-234), ported here from
   mobile/src/components/HeadlineOpening.js and mobile/src/app/start.js:

   1. the opening line: YOUR, CAREER and STARTS pop in, turn away over the
      top like a drum rolling forward, and TODAY. comes up behind them and
      echoes;
   2. the welcome, on its own clock from the moment the line is over: the
      line rises away, STREETCAR fades in over a line of people already
      walking, the streetcar drops onto the word and squashes it, springs
      back up as the streetcar with its name down the side, the last six
      people stop dead in front of it and take on their colours, the
      headline slams in from both sides and the two ways on surge up.

   Everything here is a pure function of the time `T`, in ms from the
   opening's start, so the component only paints what `frameAt` gives it,
   and a test can read any frame, the last one above all. Every timing,
   size and curve is the phone's own. */

/* ── the opening line (HeadlineOpening.js) ── */
/* the phone plays its opening at 0.7 of the times first designed */
const TEMPO = 0.7;
const t = (ms) => Math.round(ms * TEMPO);
const WORDS_AT = [250, 560, 870].map(t);
const POP_MS = t(460);
const TURN_AT = t(1750);
const TURN_STAGGER_MS = t(80);
const TURN_OUT_MS = t(420);
const TODAY_AT = t(1980);
const TODAY_MS = t(560);
const ECHO_AT = t(2480);
const ECHOES = 3;
const ECHO_STAGGER_MS = t(150);
const ECHO_MS = t(900);
const HOLD_MS = 50;
/** ms the opening line has the screen to itself. */
export const OPENING_MS = ECHO_AT + (ECHOES - 1) * ECHO_STAGGER_MS + ECHO_MS + HOLD_MS;

export const WORDS = ["YOUR", "CAREER", "STARTS"];
export const ECHO_COUNT = ECHOES;

/* ── the welcome (start.js), ms after the opening line is over ── */
const OPENING_OUT = [0, 200];
const BRAND_IN = [350, 1050];
const FALL = [490, 1050];
const HEAD_IN = [FALL[1] - 260, FALL[1]];
const SMUSH = [1050, 1270];
const PUFF = [1070, 1520];
const SPRING_AT = [1170, 1440, 1640, 1820, 2070];
const BOTTOM_IN = [FALL[1] - 180, FALL[1] + 120];
const WALKING_SINCE = -2000;
const ENTER_MS = Math.max(BOTTOM_IN[1], SPRING_AT[SPRING_AT.length - 1]);

/** When the opening line has risen away, the two ways on can be used, and it is all over. */
export const OPENING_GONE_AT = OPENING_MS + OPENING_OUT[1];
export const REVEAL_AT = OPENING_MS + BOTTOM_IN[0];
export const END_MS = OPENING_MS + ENTER_MS;

/* the welcome's sizes, in px (the phone's points) */
export const CROWD_H = 160;
export const CAR_W = 425;
export const CAR_H = 107;
export const WORD_H = 50;
const CROWD_FROM = 40;

/* ── the six who stop, and those ahead of them (StoppingLine.js) ── */
export const PICTURE_W = 240;
export const PICTURE_H = 324;
export const LINE = [
  { id: 48, skin: "#FAD2B4" },
  { id: 23, skin: "#C9CFF5" },
  { id: 42, skin: "#CFE3C8" },
  { id: 45, skin: "#926349" },
  { id: 68, skin: "#F1CDB3" },
  { id: 98, skin: null },
];
export const AHEAD = [13, 91, 2, 37, 69, 102];
const STEP = 66;
const FIRST = -30;
/** How far down the crowd's strip the people's pictures start, and how tall they are. */
export const DROP = 20;
export const PERSON_H = 170;
export const PERSON_W = (PICTURE_W * PERSON_H) / PICTURE_H;
const SPEED = 1.6;
const PACE = 103;
const SAMPLE_MS = 30;
const SETTLE_MS = 160;
const COLOUR_MS = 140;

/* ── the walk (walkCycle.js) ── */
const STEP_S = 0.55;
const BOB = 7;
const LEAN = 2;
const ROCK = 0.8;
const strideSeconds = (speed) => (2 * STEP_S) / speed;

/** The pose `s` of the way through a stride (0 to 1): its lift (0 to 1) and tilt (degrees). */
export function poseAt(s) {
  const u = (((s * 2) % 1) + 1) % 1;
  return { lift: Math.sin(Math.PI * u), tilt: LEAN + ROCK * Math.cos(2 * Math.PI * u) };
}

/* ── easing, as React Native's Easing ── */
const clamp01 = (x) => Math.min(1, Math.max(0, x));
export const linear = (x) => x;
const back = (s) => (x) => x * x * ((s + 1) * x - s);
const out = (f) => (x) => 1 - f(1 - x);
const cubicIn = (x) => x * x * x;
const quad = (x) => x * x;

/** A cubic Bézier easing through (x1, y1) and (x2, y2), as CSS's cubic-bezier(). */
export function bezier(x1, y1, x2, y2) {
  const ax = 3 * x1 - 3 * x2 + 1;
  const bx = 3 * x2 - 6 * x1;
  const cx = 3 * x1;
  const ay = 3 * y1 - 3 * y2 + 1;
  const by = 3 * y2 - 6 * y1;
  const cy = 3 * y1;
  const xAt = (s) => ((ax * s + bx) * s + cx) * s;
  const yAt = (s) => ((ay * s + by) * s + cy) * s;
  const slope = (s) => (3 * ax * s + 2 * bx) * s + cx;
  return (x) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let s = x;
    for (let i = 0; i < 8; i += 1) {
      const d = slope(s);
      if (Math.abs(d) < 1e-6) break;
      s -= (xAt(s) - x) / d;
    }
    if (s < 0 || s > 1 || Math.abs(xAt(s) - x) > 1e-5) {
      let lo = 0;
      let hi = 1;
      s = x;
      for (let i = 0; i < 40; i += 1) {
        if (xAt(s) < x) lo = s;
        else hi = s;
        s = (lo + hi) / 2;
      }
    }
    return yAt(s);
  };
}

const EASE_OUT = bezier(0.16, 1, 0.3, 1);
const GRAVITY = bezier(0.55, 0, 1, 0.45);
const POP = out(back(2));
const TURN_OUT = cubicIn;
const TURN_IN = out(back(1.3));
const ECHO = out(cubicIn);
const SURGE = out(back(1.4));
const SLAM = out(quad);

/** Piecewise straight lines through `input` to `output`, held at both ends. */
export function interpolate(x, input, output) {
  if (x <= input[0]) return output[0];
  const last = input.length - 1;
  if (x >= input[last]) return output[last];
  let i = 1;
  while (x > input[i]) i += 1;
  const k = (x - input[i - 1]) / (input[i] - input[i - 1]);
  return output[i - 1] + (output[i] - output[i - 1]) * k;
}

/* one beat of the clock `c`: [from, to] eased onto [a, b], held at both ends */
const beat = (c, [from, to], [a, b], easing = EASE_OUT) => a + (b - a) * easing(clamp01((c - from) / (to - from)));
/* an Animated.timing starting at `at`: eased, and free to overshoot on the way as the phone's do */
const timing = (T, at, duration, easing) => easing(clamp01((T - at) / duration));
const lerp = (k, a, b) => a + (b - a) * k;
const px = (n) => `${Math.round(n * 100) / 100}px`;

/* heavy capitals run about 0.62 of their size wide each */
const fit = (width, chars, max) => Math.min(max, Math.floor(width / (chars * 0.62)));

/** The type sizes for a screen `width` px wide: the opening's words, TODAY., the headline. */
export function sizesFor(width) {
  return {
    size: fit(width - 48, 11, 46),
    big: fit(width - 48, 6, 84),
    head: Math.min(39, (39 * width) / 390),
  };
}

/**
 * Who stands in the crowd's strip on a screen `width` px wide: the six who
 * stop, then those ahead of them, each with their left edge (px), their
 * colour, and their walk sampled as the phone samples it.
 */
export function castFor(width) {
  const offset = (width - 390) / 2;
  const aheadFrom = Math.max(offset + FIRST + LINE.length * STEP, width + 4);
  const row = [
    ...LINE.map((who, i) => ({ ...who, stops: true, left: offset + FIRST + i * STEP })),
    ...AHEAD.map((id, k) => ({ id, skin: null, stops: false, left: aheadFrom + k * STEP })),
  ];
  return row.map((who, i) => ({ ...who, walk: walkCurve(i * 0.37) }));
}

/* the stride sampled every SAMPLE_MS from WALKING_SINCE to the landing, `phase` of a stride ahead, then easing to standing level */
function walkCurve(phase) {
  const scale = PERSON_H / PICTURE_H;
  const input = [];
  const lift = [];
  const tilt = [];
  for (let ms = WALKING_SINCE; ms < FALL[1]; ms += SAMPLE_MS) {
    const pose = poseAt((ms - WALKING_SINCE) / 1000 / strideSeconds(SPEED) + phase);
    input.push(ms);
    lift.push(-BOB * scale * pose.lift);
    tilt.push(pose.tilt);
  }
  input.push(FALL[1] + SETTLE_MS);
  lift.push(0);
  tilt.push(0);
  return { input, lift, tilt };
}

const style = (opacity, transform = "none") => ({ opacity: String(Math.round(opacity * 1000) / 1000), transform });

/**
 * Every moving part's opacity and transform at `T` ms from the opening's
 * start, on a screen `width` by `height` px, with the crowd cast by castFor.
 */
export function frameAt(T, { width, height, cast }) {
  const { size, big } = sizesFor(width);
  const lh = size * 1.05;
  const c = T - OPENING_MS;

  /* the opening line */
  const words = WORDS.map((_, i) => {
    const v = timing(T, WORDS_AT[i], POP_MS, POP);
    const g = timing(T, TURN_AT + i * TURN_STAGGER_MS, TURN_OUT_MS, TURN_OUT);
    const opacity = interpolate(v, [0, 0.25], [0, 1]) * interpolate(g, [0, 0.8, 1], [1, 0.2, 0]);
    return style(
      opacity,
      `perspective(600px) translateX(${px(lerp(v, -size * 0.35, 0))}) translateY(${px(-lh * 0.9 * g)}) rotateX(${90 * g}deg) scale(${lerp(v, 0.35, 1)})`,
    );
  });
  const d = timing(T, TODAY_AT, TODAY_MS, TURN_IN);
  const today = style(
    interpolate(d, [0, 0.3], [0, 1]),
    `perspective(600px) translateY(${px(big * 0.9 * (1 - d))}) rotateX(${-90 * (1 - d)}deg)`,
  );
  const echoes = Array.from({ length: ECHOES }, (_, i) => {
    const e = timing(T, ECHO_AT + i * ECHO_STAGGER_MS, ECHO_MS, ECHO);
    return style(interpolate(e, [0, 0.05, 1], [0, 0.35 - i * 0.08, 0]), `scale(${lerp(e, 1, 1.5 + i * 0.25)})`);
  });
  const opening = style(beat(c, OPENING_OUT, [1, 0]), `translateY(${px(beat(c, OPENING_OUT, [0, -height * 0.3]))})`);

  /* the welcome */
  const smushAt = [SMUSH[0], SMUSH[0] + 120, SMUSH[1]];
  const word = style(
    interpolate(c, smushAt, [1, 1, 0]),
    `translateY(${px(interpolate(c, smushAt, [0, 0.39 * WORD_H, 0.42 * WORD_H]))}) scaleX(${interpolate(c, smushAt, [1, 1.16, 1.2])}) scaleY(${interpolate(c, smushAt, [1, 0.22, 0.16])})`,
  );
  const puffShow = beat(c, PUFF, [1, 0]) * interpolate(c, [PUFF[0] - 1, PUFF[0]], [0, 1]);
  const puffOut = beat(c, PUFF, [0, 26]);
  const puffs = [-1, 1].flatMap((side) =>
    [0, 1].map((k) => style(puffShow, `translateX(${px(puffOut * side)}) rotate(${side * (k ? 8 : -25)}deg)`)),
  );
  const carSX = interpolate(c, SPRING_AT, [1.18, 0.93, 1.04, 0.99, 1]);
  const carSY = interpolate(c, SPRING_AT, [0.2, 1.12, 0.95, 1.02, 1]);
  const car = style(
    interpolate(c, [SPRING_AT[0] - 1, SPRING_AT[0]], [0, 1]),
    `translateY(${px((1 - carSY) * CAR_H * 0.42)}) scaleX(${carSX}) scaleY(${carSY})`,
  );
  const fall = style(
    interpolate(c, [FALL[0], FALL[1] - 1, FALL[1] + 40], [1, 1, 0]),
    `translateY(${px(beat(c, FALL, [-height, 0], GRAVITY))})`,
  );
  const headShow = beat(c, HEAD_IN, [0, 1], linear);
  const line1 = style(headShow, `translateX(${px(beat(c, HEAD_IN, [-width, 0], SLAM))})`);
  const line2 = style(headShow, `translateX(${px(beat(c, HEAD_IN, [width, 0], SLAM))})`);
  const brand = style(beat(c, BRAND_IN, [0, 1]), `translateY(${px(beat(c, BRAND_IN, [CROWD_FROM, 0]))})`);
  const panel = style(
    interpolate(c, [BOTTOM_IN[0], BOTTOM_IN[0] + 100], [0, 1]),
    `translateY(${px(beat(c, BOTTOM_IN, [80, 0], SURGE))})`,
  );

  /* the crowd: the whole line carried along, each person bobbing in step */
  const travel = ((FALL[1] - WALKING_SINCE) / 1000) * PACE;
  const along = `translateX(${px(interpolate(c, [WALKING_SINCE, FALL[1]], [-travel, 0]))})`;
  const people = cast.map(({ walk }) =>
    style(
      1,
      `translateY(${px(interpolate(c, walk.input, walk.lift))}) rotate(${Math.round(interpolate(c, walk.input, walk.tilt) * 1000) / 1000}deg)`,
    ),
  );
  const colour = String(interpolate(c, [FALL[1], FALL[1] + COLOUR_MS], [0, 1]));

  return { words, today, echoes, opening, word, puffs, car, fall, line1, line2, brand, panel, along, people, colour };
}

/* The opening plays once a visit: coming back to the welcome (from the
   sign-in form, say) shows how it ends, as the phone's welcome stays put
   under the screens it leads to. */
let played = false;
export const openingPlayed = () => played;
export function markOpeningPlayed() {
  played = true;
}
/** For tests: as if the site had just been opened. */
export function forgetOpeningPlayed() {
  played = false;
}
