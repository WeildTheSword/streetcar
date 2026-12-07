import { flapShade, polygon, stringPath, turnAt } from "./pageTurn";

describe("turnAt", () => {
  test("before the turn starts the whole page shows and nothing is folded", () => {
    // Arrange
    const [W, H] = [1440, 900];

    // Act
    const { page, flap, edge } = turnAt(W, H, 0);

    // Assert
    expect(page).toEqual([[0, 0], [W, 0], [W, H], [0, H]]);
    expect(flap).toEqual([]);
    expect(edge).toBe(W);
  });

  test("part way, the strip right of the fold is cut away and folded over to its left", () => {
    // Arrange
    const [W, H] = [1440, 900];

    // Act
    const { page, flap, edge } = turnAt(W, H, 300);

    // Assert
    expect(page).toEqual([[0, 0], [1140, 0], [1140, H], [0, H]]);
    expect(flap).toEqual([[840, 0], [1140, 0], [1140, H], [840, H]]);
    expect(edge).toBe(840);
  });

  test("once the fold reaches the left edge no page is left", () => {
    // Arrange
    const [W, H] = [1440, 900];

    // Act
    const { page, edge } = turnAt(W, H, W);

    // Assert
    expect(page).toEqual([]);
    expect(edge).toBe(-W);
  });
});

describe("flapShade", () => {
  test("is darkest at the fold and lightest at the flap's edge", () => {
    // Arrange + Act
    const shade = flapShade(100);

    // Assert
    expect(shade).toBe("linear-gradient(to left, #d8d6cf 100.0px, #f2f1ec 122.0px, #fbfaf7 200.0px)");
  });
});

describe("stringPath", () => {
  test("draws the string straight between its ends", () => {
    // Arrange + Act
    const path = stringPath([10, 40], [300, 40]);

    // Assert
    expect(path).toBe("M 10.0 40.0 L 300.0 40.0");
  });
});

describe("polygon", () => {
  test("writes points as a CSS clip-path, and an empty shape as nothing", () => {
    // Arrange
    const square = [[0, 0], [10, 0], [10, 10]];

    // Act
    const css = polygon(square);

    // Assert
    expect(css).toBe("polygon(0.0px 0.0px, 10.0px 0.0px, 10.0px 10.0px)");
    expect(polygon([])).toBe("polygon(0 0, 0 0, 0 0)");
  });
});
