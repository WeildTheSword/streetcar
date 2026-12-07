/* ══ The crowd's rules, ported from the phone ══════════════
   Who walks by, which way and how fast (mobile/src/components/crowd/cast.js),
   and the walk cycle's numbers (walkCycle.js). Pure functions of a random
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

/* the bob from the down to the up, the held lean and the rock either side
   of it, against a picture 324 tall */
export const PICTURE_W = 240;
export const PICTURE_H = 324;
export const BOB = 7;
export const LEAN = 2;
export const ROCK = 0.8;

/** Someone from `walkers` who is not in `taken`; anyone at all when everyone is. */
export function pickNext(walkers, taken, random = Math.random) {
  const free = walkers.filter((person) => !taken.includes(person));
  const pool = free.length > 0 ? free : walkers;
  return pool[Math.floor(random() * pool.length)];
}

let dealt = 0;

/** A walk for `person`: which way (1 right, -1 left), how fast, how far along it starts. */
export function dealWalk(person, progress, random = Math.random) {
  dealt += 1;
  return {
    key: dealt,
    person,
    dir: random() < 0.5 ? 1 : -1,
    speed: SLOWEST + random() * (FASTEST - SLOWEST),
    progress,
  };
}

/** The opening crowd: `count` walks by different people, each already some way along. */
export function firstCast(walkers, count, random = Math.random) {
  const walks = [];
  for (let i = 0; i < Math.min(count, walkers.length); i += 1) {
    const person = pickNext(walkers, walks.map((walk) => walk.person), random);
    walks.push(dealWalk(person, random(), random));
  }
  return walks;
}

/** The crowd after the walker in `slot` has crossed: someone not on the stage takes over, from the start. */
export function recast(walks, slot, walkers, random = Math.random) {
  const person = pickNext(walkers, walks.map((walk) => walk.person), random);
  return walks.map((walk, i) => (i === slot ? dealWalk(person, 0, random) : walk));
}

/** Seconds to cross a stage `stageW` px wide, people `height` px tall, at `speed`. */
export function crossSeconds(stageW, height, speed) {
  const width = (PICTURE_W * height) / PICTURE_H;
  return (stageW + width) / (PACE_PER_HEIGHT * height * speed);
}

/** Seconds for one step at `speed`. */
export const stepSeconds = (speed) => STEP_S / speed;

/** The pose `t` of the way through a stride (0 to 1), the down at 0 and 0.5. */
export function poseAt(t) {
  const u = (((t * 2) % 1) + 1) % 1;
  return {
    lift: Math.sin(Math.PI * u),
    tilt: LEAN + ROCK * Math.cos(2 * Math.PI * u),
  };
}
