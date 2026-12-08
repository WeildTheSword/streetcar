import { describe, expect, test } from "vitest";
import { CURRENT_TERM, PLANNING_TERM } from "./terms";

describe("terms", () => {
  test("the planning term is Spring 2027", () => {
    // Arrange + Act
    const term = PLANNING_TERM;

    // Assert
    expect(term).toEqual({ code: "202710", name: "Spring 2027" });
  });

  test("the current term is Fall 2026", () => {
    // Arrange + Act
    const term = CURRENT_TERM;

    // Assert
    expect(term).toEqual({ code: "202630", name: "Fall 2026" });
  });
});
