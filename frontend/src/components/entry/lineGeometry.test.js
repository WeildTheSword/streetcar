import { describe, expect, test } from "vitest";
import { LINE, LINE_SPAN, PERSON_W, STEP, lineShares } from "./lineGeometry";

describe("lineGeometry", () => {
  test("the six fill the line's box exactly, first edge to last, nobody past either side", () => {
    // Arrange + Act
    const shares = lineShares();

    // Assert
    expect(shares).toHaveLength(LINE.length);
    expect(shares[0][0]).toBe(0);
    expect(shares.at(-1)[1]).toBeCloseTo(1, 10);
    for (const [left, right] of shares) {
      expect(left).toBeGreaterThanOrEqual(0);
      expect(right).toBeLessThanOrEqual(1 + 1e-12);
    }
    expect(LINE_SPAN).toBeCloseTo((LINE.length - 1) * STEP + PERSON_W, 10);
  });
});
