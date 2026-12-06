/* ══ Cast ═════════════════════════════════════════════════
   Who walks by, which way, and how fast. Pure functions of a random
   source, so the rules can be tested without rendering anything:

   - nobody is on the screen twice: the next walker is picked from the
     people who are not walking already, and the one who just left is
     not picked again straight away either;
   - a direction is dealt with every walk, and the picture is mirrored
     when it walks against the way it looks, so people only ever walk
     the way their eyes point;
   - a speed is dealt with every walk, and the walk cycle steps faster
     with it (see walkCycle.js), so a quick walker takes quicker steps
     rather than gliding. */

/* how fast a walk goes, against an ordinary one at 1 */
export const SLOWEST = 0.8;
export const FASTEST = 1.25;
/* a line strolls, slower than anyone in a crowd */
export const LINE_SPEED = 0.45;

/** Someone from `walkers` who is not in `taken`; anyone at all when everyone is. */
export function pickNext(walkers, taken, random = Math.random) {
  const free = walkers.filter((person) => !taken.includes(person));
  const pool = free.length > 0 ? free : walkers;
  return pool[Math.floor(random() * pool.length)];
}

/** A walk for `person`: which way (1 right, -1 left), how fast, and how far along it starts. */
export function dealWalk(person, progress, random = Math.random) {
  return {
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

/** The crowd after the walker in `slot` has crossed: someone not on the screen takes over, from the start. */
export function recast(walks, slot, walkers, random = Math.random) {
  const person = pickNext(walkers, walks.map((walk) => walk.person), random);
  return walks.map((walk, i) => (i === slot ? dealWalk(person, 0, random) : walk));
}

/** The horizontal scale that turns `person` to look the way `dir` walks. */
export function turnToWalk(person, dir) {
  if (person.facing !== "right") throw new Error(`Person ${person.id} faces the viewer and does not walk.`);
  return dir;
}

/** A line of `count` people at one slow pace, half walking each way.
 *  Each way is evenly spaced along the street (the k-th of m starts k/m
 *  of the way along), and those walking left are put half a gap on, so
 *  the two streams slot between each other. */
export function lineCast(walkers, count, random = Math.random) {
  const n = Math.min(count, walkers.length);
  const lane = (dir) => Array.from({ length: n }, (_, i) => i).filter((i) => (i % 2 === 0 ? 1 : -1) === dir).length;
  const walks = [];
  for (let i = 0; i < n; i += 1) {
    const dir = i % 2 === 0 ? 1 : -1;
    const k = Math.floor(i / 2);
    const m = lane(dir);
    const person = pickNext(walkers, walks.map((walk) => walk.person), random);
    walks.push({ person, dir, speed: LINE_SPEED, progress: (k + (dir === -1 ? 0.5 : 0)) / m });
  }
  return walks;
}

/** The line after the walker in `slot` has walked off: someone not in it
 *  steps in at the start of the street, the same way and at the same pace,
 *  just as the gap they fill comes round, so the spacing never changes. */
export function recastLine(walks, slot, walkers, random = Math.random) {
  const person = pickNext(walkers, walks.map((walk) => walk.person), random);
  return walks.map((walk, i) => (i === slot ? { ...walk, person, progress: 0 } : walk));
}
