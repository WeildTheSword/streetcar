/* ══ Legs ═════════════════════════════════════════════════
   The lower half of everyone in the crowd. The pictures stop at the
   waist, so the legs are drawn here, in the pictures' own ink: black
   outlines about as thick as theirs, flat white fills, some solid black.
   Pure numbers and shapes, with nothing to render, so the walker and the
   offline pose sheet draw the same person.

   - each picture's hem: where the shirt is cut, and how wide it is
     there, measured from the alpha of each walker's picture (the lowest
     opaque row under each column, the median of those within 12 pixels
     of the lowest). The legs hang from the middle of it;
   - two legs, each a thigh swinging from the hip and a shin bending at
     the knee, and a solid black shoe on the end of the shin;
   - what they wear, dealt from their id so the same person always
     wears the same: trousers, black trousers, shorts, or a skirt;
   - the walk: the leg on the ground stays straight and keeps its foot
     where it landed while the hip passes over it; the other one swings
     through with its knee bent, and straightens to land.

   Lengths are in picture pixels, as in walkCycle.js. Angles are degrees,
   positive forward, the way the person faces; the walker turns them into
   React Native's rotations, where positive turns the foot backward. */

/* outlines, about as thick as the pictures' own */
export const STROKE = 5;

/* hem to hip joint, hip to knee, knee to ankle, ankle to the ground */
export const HIP_DROP = 24;
export const THIGH = 118;
export const SHIN = 110;
export const SOLE = 18;
/* from the hip joint to the ground, a straight leg */
export const REACH = THIGH + SHIN + SOLE;
/* from the hem to the ground */
export const LEG = HIP_DROP + REACH;

/* how wide a leg is in trousers, and bare */
export const TROUSER_W = 48;
export const BARE_W = 30;
/* each hip joint from the middle of the hem */
export const SPREAD = 14;

/* the shoe: how long, how tall, and how far behind the shin its heel sits */
export const SHOE_L = 66;
export const SHOE_H = 24;
export const HEEL = 6;

/* degrees: how far a thigh swings either side of straight down, and the
   most the knee bends as the leg swings through */
export const SWING = 22;
export const KNEE = 45;
/* how far through the swing the knee is straight again */
const KNEE_DONE = 0.8;

/* the lowest hem of any walker, and the box a whole person fits in */
const LOWEST_HEM = 288;
export const FIGURE_H = LOWEST_HEM + LEG;

/* the length of one step: from the foot behind to the foot ahead, both down */
export const STEP_LENGTH = 2 * REACH * Math.sin((SWING * Math.PI) / 180);

/* each walker's hem: [where it is cut, its left edge, its right edge] */
const HEMS = {
  1: [287, 32, 202],
  2: [280, 36, 199],
  4: [280, 36, 199],
  11: [282, 52, 198],
  13: [288, 36, 202],
  20: [288, 36, 202],
  22: [287, 32, 202],
  23: [286, 34, 201],
  26: [287, 32, 202],
  35: [281, 37, 201],
  37: [280, 41, 201],
  42: [287, 44, 197],
  43: [283, 36, 199],
  44: [283, 39, 205],
  45: [278, 48, 192],
  48: [283, 43, 191],
  54: [282, 51, 191],
  63: [287, 35, 201],
  68: [284, 41, 196],
  69: [282, 52, 198],
  71: [283, 36, 199],
  75: [288, 55, 186],
  76: [288, 36, 202],
  78: [287, 32, 202],
  79: [281, 37, 201],
  80: [286, 34, 201],
  81: [285, 39, 203],
  91: [287, 32, 202],
  94: [288, 55, 186],
  98: [283, 39, 205],
  102: [283, 36, 199],
};
/* for anyone not measured: an ordinary hem */
const USUAL_HEM = [284, 38, 200];

export const OUTFITS = ["trousers", "dark", "shorts", "skirt"];

/** What `id` wears on their legs: mostly trousers, some black, a few shorts and skirts.
    The constants were picked so the skirts fall to people with long hair or a headscarf. */
export function outfitFor(id) {
  const k = (id * 13 + 8) % 16;
  if (k < 9) return "trousers";
  if (k < 12) return "dark";
  if (k < 14) return "shorts";
  return "skirt";
}

/** Where a leg is `t` of the way through its stride (0 to 1): landing at 0, leaving the ground at 0.5. */
export function legPose(t) {
  const u = ((t % 1) + 1) % 1;
  const reach = Math.sin((SWING * Math.PI) / 180);
  if (u < 0.5) {
    /* on the ground: the foot stays where it landed while the hip moves
       over it at an even pace, so the thigh's sine falls evenly */
    const thigh = (Math.asin(reach * (1 - 4 * u)) * 180) / Math.PI;
    return { thigh, knee: 0 };
  }
  /* in the air: forward again, eased at both ends, the knee bending most
     under a third of the way through and straight again by four fifths,
     so the foot skims over the ground rather than through it and lands
     on a straight leg */
  const w = (u - 0.5) / 0.5;
  return {
    thigh: -SWING * Math.cos(Math.PI * w),
    knee: KNEE * Math.sin(Math.PI * Math.min(1, w / KNEE_DONE) ** 0.7),
  };
}

/** How high the hip is, 0 to 1, `u` of the way through a step: the leg on the ground standing straight over its foot. */
export function hipRise(u) {
  const step = ((u % 1) + 1) % 1;
  const theta = (SWING * Math.PI) / 180;
  const lean = Math.asin(Math.sin(theta) * (1 - 2 * step));
  return (Math.cos(lean) - Math.cos(theta)) / (1 - Math.cos(theta));
}

/* how far the top of a thigh reaches up past the hip, to stay hidden
   under the shirt however it swings */
const TUCK = HIP_DROP + 16;

/**
 * The boxes one leg is drawn with, each relative to the joint it turns
 * about: the thigh (and shorts) to the hip, the shin and shoe to the knee.
 * A box is drawn as a view with a black border: `open` sides have none,
 * `r` rounds its corners [top left, top right, bottom right, bottom left].
 * The shin's top is open and as wide as the thigh, so a straight leg
 * reads as one line on each side, and a bent one shows a round knee in
 * front and a crease behind.
 */
export function legParts(figure) {
  const w = figure.legW;
  const round = w / 2;
  return {
    thigh: { x: -w / 2, y: -TUCK, w, h: TUCK + THIGH + round, r: [0, 0, round, round], open: ["top"] },
    shorts: figure.shorts && {
      x: -figure.shorts.w / 2,
      y: -TUCK,
      w: figure.shorts.w,
      h: TUCK + figure.shorts.h,
      r: [0, 0, 4, 4],
      open: ["top"],
    },
    shin: { x: -w / 2, y: 0, w, h: SHIN + 8, r: [0, 0, 6, 6], open: ["top"] },
    shoe: { x: -w / 2 - HEEL, y: SHIN + SOLE - SHOE_H, w: SHOE_L, h: SHOE_H, r: [10, SHOE_H / 2, 6, 6], open: [] },
  };
}

/* an A-line skirt: two halves slanting out from the middle (`skew`
   degrees about their tops), and a strip down the middle where they
   overlap, so no seam shows between them */
function skirtParts(left, right, hem) {
  const x = left + 18;
  const w = right - left - 36;
  const y = hem - 12;
  const h = 12 + HIP_DROP + 80;
  const flare = 9;
  const out = h * Math.tan((flare * Math.PI) / 180);
  const half = w / 2 + out;
  return [
    { x, y, w: half, h, r: [0, 0, 0, 6], open: ["top", "right"], skew: -flare },
    { x: x + w - half, y, w: half, h, r: [0, 0, 6, 0], open: ["top", "left"], skew: flare },
    { x: x + w / 2 - out, y, w: 2 * out, h: h - STROKE, r: [0, 0, 0, 0], open: ["top", "right", "bottom", "left"], skew: 0 },
  ];
}

/**
 * Everything needed to draw `person` from the hem down, in picture pixels:
 * the hips (the one behind first), how wide a leg is and in what, and the
 * boxes drawn with the legs, each with its fill: the seat of the trousers
 * or the skirt, and the hem across the bottom of the shirt, drawn over the
 * picture to close it.
 */
export function figureOf(person) {
  const [hem, left, right] = HEMS[person.id] ?? USUAL_HEM;
  const mid = (left + right) / 2;
  const outfit = outfitFor(person.id);
  const bare = outfit === "shorts" || outfit === "skirt";
  const hipY = hem + HIP_DROP;
  /* trousers are white, or black; bare legs are white */
  const ink = outfit === "dark" ? "#000" : "#fff";
  return {
    hem,
    mid,
    outfit,
    ink,
    legW: bare ? BARE_W : TROUSER_W,
    shorts: outfit === "shorts" ? { w: TROUSER_W, h: THIGH * 0.5 } : null,
    hips: [
      { x: mid - SPREAD, y: hipY },
      { x: mid + SPREAD, y: hipY },
    ],
    /* the seat of the trousers, its top hidden under the shirt */
    pelvis:
      outfit === "skirt"
        ? null
        : {
            x: mid - SPREAD - TROUSER_W / 2 - 2,
            y: hem - 16,
            w: 2 * SPREAD + TROUSER_W + 4,
            h: 16 + HIP_DROP + TROUSER_W / 2,
            r: [0, 0, TROUSER_W / 2, TROUSER_W / 2],
            open: ["top"],
            fill: ink,
          },
    skirt: outfit === "skirt" ? skirtParts(left, right, hem).map((part) => ({ ...part, fill: "#fff" })) : null,
    hemLine: { x: left, y: hem - STROKE / 2, w: right - left, h: STROKE, r: [2.5, 2.5, 2.5, 2.5], open: [], fill: "#000" },
  };
}

