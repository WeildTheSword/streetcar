import { backAt, curlAt, curlX, sagAt, stringPath } from "./pageTurn";

const [W, R] = [1440, 120];

describe("curlX", () => {
  test("is flat before the bend, rolls up to R past it at the side, and comes back over the top", () => {
    // Arrange
    const xb = 800;

    // Act + Assert
    expect(curlX(xb, R, -100)).toBe(700);
    expect(curlX(xb, R, (Math.PI * R) / 2)).toBeCloseTo(xb + R);
    expect(curlX(xb, R, Math.PI * R)).toBeCloseTo(xb);
    expect(curlX(xb, R, Math.PI * R + 200)).toBeCloseTo(xb - 200);
  });
});

describe("curlAt", () => {
  test("before the turn nothing is past the bend and the edge is where it was", () => {
    // Arrange + Act
    const curl = curlAt(W, R, W);

    // Assert
    expect(curl).toEqual({ past: 0, facing: 0, edge: W });
  });

  test("well into the turn the edge has come back over the top, the length of paper keeping", () => {
    // Arrange + Act
    const curl = curlAt(W, R, 700);

    // Assert: 740 px past the bend, of which half a roll still faces up
    expect(curl.past).toBe(740);
    expect(curl.facing).toBeCloseTo((Math.PI * R) / 2);
    expect(curl.edge).toBeCloseTo(700 - (740 - Math.PI * R));
  });
});

describe("backAt", () => {
  test("shows no back while the paper is still rising", () => {
    // Arrange + Act + Assert
    expect(backAt(W, R, W - 50)).toBeNull();
  });

  test("once it has turned over, the back runs from the page's edge to the top of the roll", () => {
    // Arrange + Act
    const back = backAt(W, R, 700);

    // Assert
    expect(back.from).toBeCloseTo(curlAt(W, R, 700).edge);
    expect(back.to).toBe(700 + R);
    expect(back.gradient).toMatch(/^linear-gradient\(to right, rgb\(/);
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
