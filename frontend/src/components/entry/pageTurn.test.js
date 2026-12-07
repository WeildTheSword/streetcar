import { cornerFold, sagAt, stringPath } from "./pageTurn";
import { GROMMET_IN } from "./thread";
import { grommetOf } from "./turnOver";

const [W, H] = [1440, 900];
const sOf = ([x, y], n) => x * n[0] + y * n[1];

describe("cornerFold", () => {
  test("before the turn the whole page is flat and nothing is lifted", () => {
    // Arrange + Act
    const fold = cornerFold(W, H, 0);

    // Assert
    expect(fold.flat).toHaveLength(4);
    expect(fold.flap).toHaveLength(0);
  });

  test("a little way in, only the bottom right corner is lifted, as a triangle whose point lies by the corner", () => {
    // Arrange + Act
    const fold = cornerFold(W, H, 0.05);

    // Assert
    expect(fold.flap).toHaveLength(3);
    const lifted = fold.flap.map(([x, y]) => x + y);
    expect(Math.min(...lifted)).toBeGreaterThan(W + H - 400);
    expect(fold.flat.some(([x, y]) => x === 0 && y === 0)).toBe(true);
  });

  test("the lifted part is the corner folded over the fold line, so it lies on the flat side of it", () => {
    // Arrange + Act
    const fold = cornerFold(W, H, 0.4);

    // Assert
    for (const p of fold.flap) expect(sOf(p, fold.n)).toBeLessThanOrEqual(fold.at + 1e-6);
    expect(sOf([W, H], fold.n)).toBeCloseTo(Math.hypot(W, H));
  });

  test("by the end the fold has swept to the top left corner and nothing is left flat", () => {
    // Arrange + Act
    const fold = cornerFold(W, H, 1);

    // Assert
    expect(fold.at).toBeCloseTo(0);
    expect(fold.flat.length).toBeLessThan(3);
  });
});

describe("grommetOf", () => {
  test("is in the bottom right corner of the part of the page in the window, in the page's own coordinates", () => {
    // Arrange
    const shown = { left: 0, top: 0, width: 1440, height: 810, rect: { left: 0, top: -40 } };

    // Act
    const [x, y] = grommetOf(shown);

    // Assert
    expect(x).toBe(1440 - GROMMET_IN);
    expect(y).toBe(810 + 40 - GROMMET_IN);
  });
});

describe("stringPath", () => {
  test("hangs the string below the straight line by its sag, and draws it straight with none", () => {
    // Arrange + Act
    const hanging = stringPath([0, 40], [100, 40], 5);
    const taut = stringPath([0, 40], [100, 40]);

    // Assert: a quadratic's middle is half way to its control point
    expect(hanging).toBe("M 0.0 40.0 Q 50.0 50.0 100.0 40.0");
    expect(taut).toBe("M 0.0 40.0 Q 50.0 40.0 100.0 40.0");
  });

  test("bellies out to the lower left of a line that runs steeply down to the right, as a slack thread does", () => {
    // Arrange + Act
    const path = stringPath([100, 0], [100, 200], 10);

    // Assert: the control point is 2 x sag to the left of the vertical line's middle
    expect(path).toBe("M 100.0 0.0 Q 80.0 100.0 100.0 200.0");
  });
});

describe("sagAt", () => {
  test("droops at rest, is pulled taut, and twangs a little before settling straight", () => {
    // Arrange
    const [rest, taut] = [6, 0.1];

    // Act + Assert
    expect(sagAt(0, rest, taut)).toBe(6);
    expect(sagAt(0.05, rest, taut)).toBeCloseTo(3);
    expect(Math.abs(sagAt(0.12, rest, taut))).toBeGreaterThan(0);
    expect(Math.abs(sagAt(0.9, rest, taut))).toBeLessThan(0.01);
  });
});
