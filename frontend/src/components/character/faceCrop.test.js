import { describe, expect, test } from "vitest";
import { FACE_SIDE, faceCrop } from "@/components/character/faceCrop";

describe("faceCrop", () => {
  test("a known drawing gets the square measured around its own head", () => {
    // Arrange
    const peepId = 26;

    // Act
    const crop = faceCrop(peepId);

    // Assert
    expect(crop).toEqual({ x: 36, y: 0, size: FACE_SIDE });
  });

  test("two drawings with heads in different places get different crops", () => {
    // Arrange
    const ids = [13, 105];

    // Act
    const [first, second] = ids.map(faceCrop);

    // Assert
    expect(first).toEqual({ x: 42, y: 12, size: 172 });
    expect(second).toEqual({ x: 40, y: 4, size: 172 });
  });

  test("a drawing with no measurement falls back to the usual head position", () => {
    // Arrange
    const unknown = 999;

    // Act
    const crop = faceCrop(unknown);

    // Assert
    expect(crop).toEqual({ x: 40, y: 16, size: FACE_SIDE });
  });
});
