import { END_S, polygon, turnAt } from "./pageTurn";

describe("turnAt", () => {
  test("before the turn starts the whole page shows and nothing is folded", () => {
    // Arrange
    const [W, H] = [1440, 900];

    // Act
    const { page, flap } = turnAt(W, H, 0);

    // Assert
    expect(page).toEqual([[0, 0], [W, 0], [W, H], [0, H]]);
    expect(flap).toEqual([]);
  });

  test("early on only the bottom-right corner is cut away and folded up and left", () => {
    // Arrange
    const [W, H] = [1440, 900];

    // Act
    const { page, flap } = turnAt(W, H, 0.1);

    // Assert: the corner is gone from the page
    expect(page).not.toContainEqual([W, H]);
    expect(page).toContainEqual([0, 0]);
    // the flap is the corner's triangle, mirrored over the page: every point up and left of the corner
    expect(flap).toHaveLength(3);
    for (const [x, y] of flap) {
      expect(x).toBeLessThanOrEqual(W + 1e-6);
      expect(y).toBeLessThanOrEqual(H + 1e-6);
    }
  });

  test("by the end the fold has passed the top-left corner and no page is left", () => {
    // Arrange
    const [W, H] = [1440, 900];

    // Act
    const { page } = turnAt(W, H, END_S);

    // Assert
    expect(page).toEqual([]);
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
