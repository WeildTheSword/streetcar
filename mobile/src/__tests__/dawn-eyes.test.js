import { EYE, createDirector, damping, eyePair, keyDelay, lidAt, restingFace, springStep } from "../components/dawn/eyes";

describe("Dawn's eye maths", () => {
  test("facing forward, the two eyes are the same size and mirror each other", () => {
    // Arrange
    const forward = { x: 0, y: 0 };

    // Act
    const [left, right] = eyePair(forward.x, forward.y);

    // Assert
    expect(left.w).toBeCloseTo(right.w, 10);
    expect(left.h).toBeCloseTo(right.h, 10);
    expect(left.cy).toBeCloseTo(right.cy, 10);
    expect(50 - left.cx).toBeCloseTo(right.cx - 50, 10);
    expect(left.tilt).toBeCloseTo(0, 10);
    expect(left.opacity).toBe(1);
  });

  test("a turn makes the far eye narrower than the near one, and both move with the face", () => {
    // Arrange
    const [forwardLeft] = eyePair(0, 0);

    // Act
    const [near, far] = eyePair(0.6, 0);

    // Assert
    expect(far.w).toBeLessThan(near.w);
    expect(near.cx).toBeGreaterThan(forwardLeft.cx);
  });

  test("the size is written as size: the height follows the lids, never a scale", () => {
    // Arrange
    const open = eyePair(0, 0, 1)[0];

    // Act
    const shut = eyePair(0, 0, lidAt(80))[0];

    // Assert
    expect(open.h).toBeLessThanOrEqual(EYE.h);
    expect(shut.h).toBeCloseTo(open.h * 0.1, 5);
    expect(shut.w).toBeCloseTo(open.w, 10);
  });

  test("a diagonal look tilts the pair", () => {
    // Arrange
    const corner = { x: 0.5, y: 0.5 };

    // Act
    const [left, right] = eyePair(corner.x, corner.y);

    // Assert
    expect(left.tilt).toBeCloseTo(16, 10);
    expect(right.tilt).toBe(left.tilt);
  });

  test("the spring carries the face toward its target, overshooting more with more bounce", () => {
    // Arrange
    const run = (bounce) => {
      const face = { ...restingFace(), tx: 0.5 };
      let peak = 0;
      for (let i = 0; i < 240; i += 1) peak = Math.max(peak, springStep(face, 1, bounce).x);
      return { face, peak };
    };

    // Act
    const calm = run(0);
    const lively = run(100);

    // Assert
    expect(calm.face.x).toBeCloseTo(0.5, 2);
    expect(lively.peak).toBeGreaterThan(calm.peak);
    expect(damping(30)).toBeCloseTo(0.274, 10);
  });

  test("a blink closes the lids and opens them again in 160 ms", () => {
    // Arrange
    const moments = [-1, 0, 80, 159, 160];

    // Act
    const lids = moments.map(lidAt);

    // Assert
    expect(lids[0]).toBe(1);
    expect(lids[1]).toBe(1);
    expect(lids[2]).toBeCloseTo(0.1, 10);
    expect(lids[3]).toBeGreaterThan(0.9);
    expect(lids[4]).toBe(1);
  });
});

describe("Dawn's script", () => {
  test("a new line dips the eyes to settle, then glances toward what it is about, then comes back", () => {
    // Arrange
    const director = createDirector({ follow: 60, random: () => 0.5 });

    // Act
    director.say(0, { x: 0, y: 2 });
    const settling = director.frame(100);
    const glancing = director.frame(1000);
    const back = director.frame(2000);

    // Assert
    expect(settling.tx).toBe(0);
    expect(settling.ty).toBeGreaterThan(0);
    expect(glancing).toMatchObject({ tx: 0, ty: 0.6 });
    expect(back).toMatchObject({ tx: 0, ty: 0 });
  });

  test("left alone she glances somewhere every five seconds, holds it, and looks back", () => {
    // Arrange
    const director = createDirector({ random: () => 0 });
    director.frame(0);

    // Act
    const before = director.frame(4999);
    const glance = director.frame(5000);
    const held = director.frame(5800);
    const after = director.frame(5950);

    // Assert
    expect(before).toMatchObject({ tx: 0, ty: 0 });
    expect(glance.tx).toBeCloseTo(0.45, 10);
    expect(held.tx).toBe(glance.tx);
    expect(after).toMatchObject({ tx: 0, ty: 0 });
  });

  test("she blinks every couple of seconds", () => {
    // Arrange
    const director = createDirector({ random: () => 0 });
    director.frame(0);

    // Act
    const open = director.frame(1999).lid;
    director.frame(2000);
    const closing = director.frame(2080).lid;
    const again = director.frame(4000);
    const closingAgain = director.frame(4080).lid;

    // Assert
    expect(open).toBe(1);
    expect(closing).toBeCloseTo(0.1, 10);
    expect(again.lid).toBe(1);
    expect(closingAgain).toBeCloseTo(0.1, 10);
  });

  test("typing waits about 38 ms a key, with up to 30 ms of jitter", () => {
    // Arrange
    const extremes = [() => 0, () => 0.999];

    // Act
    const [fastest, slowest] = extremes.map(keyDelay);

    // Assert
    expect(fastest).toBe(38);
    expect(slowest).toBeLessThan(68);
  });
});
