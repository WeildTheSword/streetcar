import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { leaveGoogleMarker, takeGoogleMarker } from "./googleMarker";

describe("googleMarker", () => {
  beforeEach(() => sessionStorage.clear());
  afterEach(() => vi.unstubAllGlobals());

  test("is not there until it is left", () => {
    // Arrange: nothing has been left

    // Act
    const found = takeGoogleMarker();

    // Assert
    expect(found).toBe(false);
  });

  test("can be taken once", () => {
    // Arrange
    leaveGoogleMarker();

    // Act
    const taken = [takeGoogleMarker(), takeGoogleMarker()];

    // Assert
    expect(taken).toEqual([true, false]);
  });

  test("counts as missing when storage is blocked", () => {
    // Arrange
    const blocked = () => {
      throw new DOMException("Blocked", "SecurityError");
    };
    vi.stubGlobal("sessionStorage", { getItem: blocked, setItem: blocked, removeItem: blocked });

    // Act
    leaveGoogleMarker();
    const found = takeGoogleMarker();

    // Assert
    expect(found).toBe(false);
  });
});
