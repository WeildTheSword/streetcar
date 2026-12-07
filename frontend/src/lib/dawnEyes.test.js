import { describe, expect, test } from "vitest";
import { createDirector, eyePair } from "./dawnEyes";

describe("Dawn's eye maths", () => {
  test("facing forward, the two eyes are the same size and mirror each other", () => {
    // Arrange
    const forward = { x: 0, y: 0 };

    // Act
    const [left, right] = eyePair(forward.x, forward.y);

    // Assert
    expect(left.w).toBeCloseTo(right.w, 10);
    expect(left.h).toBeCloseTo(right.h, 10);
    expect(50 - left.cx).toBeCloseTo(right.cx - 50, 10);
  });

  test("a turn makes the far eye narrower", () => {
    // Arrange
    const turnedLeft = { x: -0.6, y: 0 };

    // Act
    const [far, near] = eyePair(turnedLeft.x, turnedLeft.y);

    // Assert
    expect(far.w).toBeLessThan(near.w);
  });

  test("the script glances toward what she is talking about after settling", () => {
    // Arrange
    const director = createDirector({ follow: 60, random: () => 0.5 });

    // Act
    director.say(0, { x: 3, y: 0 });
    const look = director.frame(600);

    // Assert
    expect(look).toMatchObject({ tx: 0.6, ty: 0 });
  });
});
