import { LINE_SPEED, dealWalk, firstCast, lineCast, pickNext, recast, recastLine, turnToWalk } from "../components/crowd/cast";
import { PEOPLE, WALKERS } from "../components/crowd/people";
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
    const stepsAcrossSlow = crossSeconds(slow) / strideSeconds(slow);
    const stepsAcrossFast = crossSeconds(fast) / strideSeconds(fast);

    // Assert
    expect(strideSeconds(fast)).toBeLessThan(strideSeconds(slow));
    expect(stepsAcrossFast).toBeCloseTo(stepsAcrossSlow);
  });
});

describe("a crowd walking in a line", () => {
  test("half walk each way, all at the same slow pace, each way evenly spaced and the two offset", () => {
    // Arrange
    const random = seeded(7);

    // Act
    const walks = lineCast(WALKERS, 12, random);

    // Assert
    const right = walks.filter((walk) => walk.dir === 1);
    const left = walks.filter((walk) => walk.dir === -1);
    expect(right).toHaveLength(6);
    expect(left).toHaveLength(6);
    expect(walks.every((walk) => walk.speed === LINE_SPEED)).toBe(true);
    expect(LINE_SPEED).toBeLessThan(0.8);
    expect(right.map((walk) => walk.progress)).toEqual([0, 1, 2, 3, 4, 5].map((k) => k / 6));
    expect(left.map((walk) => walk.progress)).toEqual([0, 1, 2, 3, 4, 5].map((k) => (k + 0.5) / 6));
    expect(new Set(ids(walks)).size).toBe(12);
  });

  test("whoever walks off is followed at the start of the street by someone not in the line, the same way and pace", () => {
    // Arrange
    const random = seeded(11);
    const walks = lineCast(WALKERS, 10, random);

    // Act
    const next = recastLine(walks, 3, WALKERS, random);

    // Assert
    expect(next[3].progress).toBe(0);
    expect(next[3].dir).toBe(walks[3].dir);
    expect(next[3].speed).toBe(LINE_SPEED);
    expect(ids(walks)).not.toContain(next[3].person.id);
    expect(next.filter((_, i) => i !== 3)).toEqual(walks.filter((_, i) => i !== 3));
  });
});
