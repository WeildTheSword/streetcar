import { describe, expect, test } from "vitest";
import { crossingAt, firstCast, recast, seeded } from "./crowd";

/* a random source that always answers `value` */
const always = (value) => () => value;

describe("crowd", () => {
  test("the opening crowd stands in one even row across the stage", () => {
    // Arrange
    const walkers = [1, 2, 3, 4];

    // Act: no jitter (0.5), so every spot is its even place
    const walks = firstCast(walkers, 4, always(0.5));

    // Assert
    expect(walks.map((walk) => walk.spot)).toEqual([0.125, 0.375, 0.625, 0.875]);
  });

  test("a spot puts its person's centre there, whichever way they walk", () => {
    // Arrange
    const stageW = 1000;
    const width = 100;

    // Act
    const right = crossingAt({ spot: 0.25, dir: 1 }, stageW, width);
    const left = crossingAt({ spot: 0.25, dir: -1 }, stageW, width);

    // Assert: a crossing starts a person's width off the left, centre at -width/2
    expect(-width / 2 + right * (stageW + width)).toBeCloseTo(250, 10);
    /* the walk to the left is mirrored about the stage's middle */
    expect(stageW - (-width / 2 + left * (stageW + width))).toBeCloseTo(250, 10);
  });

  test("someone dealt in after a crossing starts from just off the stage", () => {
    // Arrange
    const walks = firstCast([1, 2, 3], 2, always(0.5));

    // Act
    const next = recast(walks, 0, [1, 2, 3], always(0.5));

    // Assert
    expect(next[0].person).toBe(1);
    expect(crossingAt(next[0], 1000, 100)).toBe(0);
    expect(next[1]).toBe(walks[1]);
  });

  test("a seeded source gives the same numbers for the same seed, and others for another", () => {
    // Arrange
    const draw = (seed) => {
      const random = seeded(seed);
      return [random(), random(), random()];
    };

    // Act
    const once = draw(180);
    const again = draw(180);
    const other = draw(188);

    // Assert
    expect(again).toEqual(once);
    expect(other).not.toEqual(once);
    for (const n of once) expect(n >= 0 && n < 1).toBe(true);
  });
});
