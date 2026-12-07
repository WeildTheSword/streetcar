/* ══ The crowd's rules, ported from the phone ══════════════
   Who walks by, which way and how fast (mobile/src/components/crowd/cast.js),
   and how long a step takes (walkCycle.js). Pure functions of a random
   source, so they can be tested without rendering anything:

   - nobody is on the stage twice: the next walker is picked from the people
     who are not walking already;
   - a direction is dealt with every walk, and the picture is mirrored when
     it walks to the left, so people only ever walk the way their eyes point
     (every walker's drawing looks to the viewer's right);
   - a speed is dealt with every walk, and the steps quicken with it, so a
     quick walker takes quicker steps rather than gliding. */

/* how fast a walk goes, against an ordinary one at 1 */
export const SLOWEST = 0.8;
export const FASTEST = 1.25;

/* seconds for one step at speed 1 */
export const STEP_S = 0.55;
/* the phone's pace at speed 1: a 390 pt screen in 8 s, for people 130 pt
   tall; here it is kept in proportion to how tall the people are drawn */
const PACE_PER_HEIGHT = 390 / 8 / 130;

/* the people's pictures, in px */
export const PICTURE_W = 240;
export const PICTURE_H = 324;

/**
 * A random source that gives the same numbers every time for the same
 * `seed` (mulberry32), so the opening crowd is one fixed line-up (SCRUM-183).
 */
export function seeded(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Someone from `walkers` who is not in `taken`; anyone at all when everyone is. */
export function pickNext(walkers, taken, random = Math.random) {
  const free = walkers.filter((person) => !taken.includes(person));
  const pool = free.length > 0 ? free : walkers;
  return pool[Math.floor(random() * pool.length)];
}

let dealt = 0;

/**
 * A walk for `person`: which way (1 right, -1 left), how fast, and where it
 * starts: `spot`, the share of the stage (0 to 1) the person stands centred
 * on, or null to start just off the stage.
 */
export function dealWalk(person, spot, random = Math.random) {
  dealt += 1;
  return {
    key: dealt,
    person,
    dir: random() < 0.5 ? 1 : -1,
    speed: SLOWEST + random() * (FASTEST - SLOWEST),
    spot,
  };
}

/* how far a spot may stray from its even place, as a share of the gap */
const JITTER = 0.2;

/**
 * The opening crowd: `count` walks by different people, standing in one even
 * row across the stage (SCRUM-172), each a little off its even place so the
 * row does not read as ruled.
 */
export function firstCast(walkers, count, random = Math.random) {
  const walks = [];
  const n = Math.min(count, walkers.length);
  for (let i = 0; i < n; i += 1) {
    const person = pickNext(walkers, walks.map((walk) => walk.person), random);
    walks.push(dealWalk(person, (i + 0.5 + (random() - 0.5) * 2 * JITTER) / n, random));
  }
  return walks;
}

/** The crowd after the walker in `slot` has crossed: someone not on the stage takes over, from the start. */
export function recast(walks, slot, walkers, random = Math.random) {
  const person = pickNext(walkers, walks.map((walk) => walk.person), random);
  return walks.map((walk, i) => (i === slot ? dealWalk(person, null, random) : walk));
}

/** Seconds to cross a stage `stageW` px wide, people `height` px tall, at `speed`. */
export function crossSeconds(stageW, height, speed) {
  const width = (PICTURE_W * height) / PICTURE_H;
  return (stageW + width) / (PACE_PER_HEIGHT * height * speed);
}

/**
 * How far through its crossing (0 to 1) a walk is, for a person `width` px
 * wide on a stage `stageW` px wide: where its spot puts them, or the start.
 * A crossing runs from just off the left edge to just off the right; a walk
 * to the left is the same crossing mirrored.
 */
export function crossingAt(walk, stageW, width) {
  if (walk.spot == null) return 0;
  const centre = walk.dir < 0 ? 1 - walk.spot : walk.spot;
  return (centre * stageW + width / 2) / (stageW + width);
}

/** Seconds for one step at `speed`. */
export const stepSeconds = (speed) => STEP_S / speed;
