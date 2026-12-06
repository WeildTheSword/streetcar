import { dealWalk, firstCast, pickNext, recast, turnToWalk } from "../components/crowd/cast";
import { PEOPLE, WALKERS } from "../components/crowd/people";
import {
  KNEE,
  LEG,
  OUTFITS,
  REACH,
  SHIN,
  SOLE,
  STEP_LENGTH,
  SWING,
  THIGH,
  figureOf,
  legPose,
  outfitFor,
} from "../components/crowd/legs";
import { BOB, LEAN, ROCK, SQUASH, crossSeconds, poseAt, strideCurves, strideSeconds } from "../components/crowd/walkCycle";

/* A repeatable stand-in for Math.random. */
function seeded(seed) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

const ids = (walks) => walks.map((walk) => walk.person.id);

describe("the people", () => {
  test("everyone is their own entry, in the order of the pictures", () => {
    // Arrange
    const expected = Array.from({ length: 105 }, (_, i) => i);

    // Act
    const order = PEOPLE.map((person) => person.id);

    // Assert
    expect(order).toEqual(expected);
    for (const person of PEOPLE) {
      expect(person.picture).toBeTruthy();
      expect(["right", "front"]).toContain(person.facing);
    }
  });

  test("the walkers are the same 31 as before, all looking right", () => {
    // Arrange
    const before = [1, 2, 4, 11, 13, 20, 22, 23, 26, 35, 37, 42, 43, 44, 45, 48, 54, 63, 68, 69, 71, 75, 76, 78, 79, 80, 81, 91, 94, 98, 102];

    // Act
    const walking = WALKERS.map((person) => person.id);

    // Assert
    expect(walking).toEqual(before);
    expect(WALKERS.every((person) => person.facing === "right")).toBe(true);
  });

  test("everyone left out says why, and nobody facing the viewer walks", () => {
    // Arrange
    const leftOut = PEOPLE.filter((person) => !person.walks);

    // Act
    const unexplained = leftOut.filter((person) => !person.why);
    const frontWalkers = PEOPLE.filter((person) => person.facing === "front" && person.walks);

    // Assert
    expect(unexplained).toEqual([]);
    expect(frontWalkers).toEqual([]);
  });
});

describe("the cast", () => {
  test("the next walker is never someone already on the screen", () => {
    // Arrange
    const [last, ...taken] = [...WALKERS].reverse();

    // Act
    const picks = [0, 0.5, 0.999].map((r) => pickNext(WALKERS, taken, () => r));

    // Assert
    expect(picks).toEqual([last, last, last]);
  });

  test("when everyone is on the screen, anyone may come next", () => {
    // Arrange
    const taken = [...WALKERS];

    // Act
    const pick = pickNext(WALKERS, taken, () => 0.5);

    // Assert
    expect(WALKERS).toContain(pick);
  });

  test("the opening crowd has nobody twice, and no more people than there are walkers", () => {
    // Arrange
    const random = seeded(7);

    // Act
    const small = firstCast(WALKERS, 11, random);
    const large = firstCast(WALKERS, 40, random);

    // Assert
    expect(new Set(ids(small)).size).toBe(11);
    expect(new Set(ids(large)).size).toBe(WALKERS.length);
  });

  test("however long the crowd walks, nobody is on the screen twice, and nobody turns straight back", () => {
    // Arrange
    const random = seeded(42);
    let walks = firstCast(WALKERS, 11, random);
    const repeats = [];
    const returns = [];

    // Act
    for (let n = 0; n < 500; n += 1) {
      const slot = Math.floor(random() * walks.length);
      const leaving = walks[slot].person;
      walks = recast(walks, slot, WALKERS, random);
      if (new Set(ids(walks)).size !== walks.length) repeats.push(ids(walks));
      if (walks[slot].person === leaving) returns.push(leaving.id);
    }

    // Assert
    expect(repeats).toEqual([]);
    expect(returns).toEqual([]);
  });

  test("a recast walk starts from the beginning, and the others carry on untouched", () => {
    // Arrange
    const random = seeded(3);
    const walks = firstCast(WALKERS, 5, random);

    // Act
    const next = recast(walks, 2, WALKERS, random);

    // Assert
    expect(next[2].progress).toBe(0);
    expect(next.filter((_, i) => i !== 2)).toEqual(walks.filter((_, i) => i !== 2));
  });

  test("each walker is turned to look the way it walks", () => {
    // Arrange
    const person = WALKERS[0];
    const goingLeft = dealWalk(person, 0, () => 0.9);
    const goingRight = dealWalk(person, 0, () => 0.1);

    // Act
    const left = turnToWalk(person, goingLeft.dir);
    const right = turnToWalk(person, goingRight.dir);

    // Assert
    expect(goingLeft.dir).toBe(-1);
    expect(left).toBe(-1);
    expect(goingRight.dir).toBe(1);
    expect(right).toBe(1);
  });

  test("someone facing the viewer cannot be turned to walk", () => {
    // Arrange
    const facingUs = PEOPLE.find((person) => person.facing === "front");

    // Act
    const turn = () => turnToWalk(facingUs, 1);

    // Assert
    expect(turn).toThrow("faces the viewer");
  });
});

describe("the walk cycle", () => {
  test("the body bobs twice a stride, lowest as each foot lands and highest as the legs pass", () => {
    // Arrange
    const at = (t) => poseAt(t).lift;

    // Act
    const downs = [at(0), at(0.5)];
    const ups = [at(0.25), at(0.75)];

    // Assert
    expect(downs[0]).toBeCloseTo(0);
    expect(downs[1]).toBeCloseTo(0);
    expect(ups[0]).toBeCloseTo(1);
    expect(ups[1]).toBeCloseTo(1);
  });

  test("the body settles only around the landing, and always leans the way it walks", () => {
    // Arrange
    const samples = Array.from({ length: 100 }, (_, i) => poseAt(i / 100));

    // Act
    const landing = poseAt(0);
    const passing = poseAt(0.25);

    // Assert
    expect(landing.squashY).toBeCloseTo(1 - SQUASH);
    expect(passing.squashY).toBeCloseTo(1);
    expect(landing.tilt).toBeCloseTo(LEAN + ROCK);
    expect(passing.tilt).toBeCloseTo(LEAN - ROCK);
    expect(samples.every((pose) => pose.tilt > 0)).toBe(true);
  });

  test("the curves loop without a seam, and a walker's phase moves where it starts", () => {
    // Arrange
    const scale = 0.8;

    // Act
    const atDown = strideCurves(0, scale);
    const atUp = strideCurves(0.25, scale);

    // Assert
    for (const key of ["translateY", "rotate", "scaleX", "scaleY"]) {
      expect(atUp[key][0]).toEqual(atUp[key][atUp[key].length - 1]);
    }
    expect(atDown.translateY[0]).toBeCloseTo(0);
    expect(atUp.translateY[0]).toBeCloseTo(-BOB * scale);
  });

  test("a faster walker takes quicker steps of the same length", () => {
    // Arrange
    const slow = 0.8;
    const fast = 1.25;

    // Act
    const stepsAcrossSlow = crossSeconds(slow, 2000) / strideSeconds(slow);
    const stepsAcrossFast = crossSeconds(fast, 2000) / strideSeconds(fast);

    // Assert
    expect(strideSeconds(fast)).toBeLessThan(strideSeconds(slow));
    expect(stepsAcrossFast).toBeCloseTo(stepsAcrossSlow);
  });

  test("the walk across goes a step length a step, so the foot on the ground does not slide", () => {
    // Arrange
    const speed = 1.1;

    // Act
    const groundSpeed = 2000 / crossSeconds(speed, 2000);
    const stepSpeed = STEP_LENGTH / (strideSeconds(speed) / 2);

    // Assert
    expect(groundSpeed).toBeCloseTo(stepSpeed);
  });

  test("each stride turns both legs, half a stride apart, and loops without a seam", () => {
    // Arrange
    const deg = (value) => parseFloat(value);

    // Act
    const { legs } = strideCurves(0, 0.8);

    // Assert
    expect(legs).toHaveLength(2);
    for (const leg of legs) {
      expect(leg.thigh[0]).toEqual(leg.thigh[leg.thigh.length - 1]);
      expect(leg.knee[0]).toEqual(leg.knee[leg.knee.length - 1]);
    }
    // on the down at 0 the front leg lands ahead (a negative turn) as the one behind leaves
    expect(deg(legs[1].thigh[0])).toBeCloseTo(-SWING);
    expect(deg(legs[0].thigh[0])).toBeCloseTo(SWING);
  });
});

describe("the legs", () => {
  const rad = (d) => (d * Math.PI) / 180;
  /* how far below the hip a foot is, the leg posed `pose` */
  const depth = (pose) => THIGH * Math.cos(rad(pose.thigh)) + (SHIN + SOLE) * Math.cos(rad(pose.thigh - pose.knee));
  const samples = Array.from({ length: 400 }, (_, i) => i / 400);

  test("a leg swings about 22 degrees either way, and its knee bends no more than 45, and only forward", () => {
    // Arrange
    const poses = samples.map(legPose);

    // Act
    const thighs = poses.map((pose) => pose.thigh);
    const knees = poses.map((pose) => pose.knee);

    // Assert
    expect(Math.max(...thighs)).toBeCloseTo(SWING);
    expect(Math.min(...thighs)).toBeCloseTo(-SWING, 0);
    expect(Math.max(...knees)).toBeLessThanOrEqual(KNEE + 1e-9);
    expect(Math.max(...knees)).toBeGreaterThan(KNEE * 0.95);
    expect(Math.min(...knees)).toBeGreaterThanOrEqual(0);
  });

  test("the leg on the ground stays straight while the other swings through with a bent knee", () => {
    // Arrange
    const standing = samples.filter((t) => t < 0.5).map(legPose);
    const swinging = legPose(0.65);

    // Act
    const bentWhileStanding = standing.filter((pose) => pose.knee !== 0);

    // Assert
    expect(bentWhileStanding).toEqual([]);
    expect(swinging.knee).toBeGreaterThan(30);
  });

  test("the bob keeps the foot on the ground level all stride, and the swinging foot off it", () => {
    // Arrange
    const ground = (t) => REACH * Math.cos(rad(SWING)) + BOB * poseAt(t).lift;

    // Act
    const misses = samples.map((t) => Math.abs(Math.max(depth(legPose(t)), depth(legPose(t + 0.5))) - ground(t)));
    const scrapes = samples
      .filter((t) => t % 0.5 > 0.02 && t % 0.5 < 0.48)
      .map((t) => ground(t) - depth(legPose(t < 0.5 ? t + 0.5 : t)));

    // Assert
    expect(Math.max(...misses)).toBeLessThan(1e-6);
    expect(Math.min(...scrapes)).toBeGreaterThanOrEqual(0);
  });

  test("everyone who walks has their own hem measured, and wears one of the outfits, the same every time", () => {
    // Arrange
    const figures = WALKERS.map((person) => [figureOf(person), figureOf(person)]);

    // Act
    const outfits = new Set(figures.map(([figure]) => figure.outfit));

    // Assert
    for (const [first, again] of figures) {
      expect(again).toEqual(first);
      expect(first.hem).toBeGreaterThan(270);
      expect(first.hips).toHaveLength(2);
    }
    expect([...outfits].sort()).toEqual([...OUTFITS].sort());
    expect(WALKERS.filter((person) => outfitFor(person.id) === "trousers").length).toBeGreaterThan(WALKERS.length / 2);
  });

  test("the legs are about as long as the picture of the person above them, head to hem", () => {
    // Arrange
    const headToHem = 288 - 40;

    // Act
    const ratio = LEG / headToHem;

    // Assert
    expect(ratio).toBeGreaterThanOrEqual(1);
    expect(ratio).toBeLessThanOrEqual(1.15);
  });
});
