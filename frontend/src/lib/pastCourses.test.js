import { describe, expect, test } from "vitest";
import { creditsLabel, earnedCredits, groupByTerm, isCurrentTerm, leaveOutCurrent, newestTermFirst } from "./pastCourses";

const c = (term, credits, status = "COMPLETED") => ({ code: "TEST 1000", term, credits, status });

describe("past courses", () => {
  test("terms sort newest first, with a term that has no year last", () => {
    // Arrange
    const terms = ["Spring 2023", "Unknown term", "Fall 2023", "Summer 2023", "Fall 2024", "Winter 2023"];

    // Act
    const sorted = [...terms].sort(newestTermFirst);

    // Assert
    expect(sorted).toEqual(["Fall 2024", "Fall 2023", "Summer 2023", "Spring 2023", "Winter 2023", "Unknown term"]);
  });

  test("a year alone and a year before the season are still understood", () => {
    // Act and Assert
    expect(["2022", "2024 Fall", "Other term"].sort(newestTermFirst)).toEqual(["2024 Fall", "2022", "Other term"]);
    expect(["B term", "A term"].sort(newestTermFirst)).toEqual(["A term", "B term"]);
  });

  test("grouping totals each term and leaves out credits still in progress", () => {
    // Arrange
    const list = [c("Fall 2023", 3), c("Spring 2024", 4, "IN_PROGRESS"), c("Fall 2023", 1.5, "TRANSFER")];

    // Act
    const groups = groupByTerm(list);

    // Assert
    expect(groups.map((g) => [g.term, g.credits, g.courses.length])).toEqual([
      ["Spring 2024", 0, 1],
      ["Fall 2023", 4.5, 2],
    ]);
    expect(earnedCredits(list)).toBe(4.5);
  });

  test("credits read as singular for one and plural otherwise", () => {
    // Act and Assert
    expect([creditsLabel(1), creditsLabel(3), creditsLabel(0.5)]).toEqual(["1 credit", "3 credits", "0.5 credits"]);
  });

  test("the catalogue term reads the same in either printed order, and in-progress courses of it are left out", () => {
    // Arrange
    const list = [
      { code: "A 1", term: "2026 Fall", credits: 3, status: "IN_PROGRESS" },
      { code: "B 1", term: "Fall 2026", credits: 3, status: "IN_PROGRESS" },
      { code: "C 1", term: "Fall 2026", credits: 3, status: "COMPLETED" },
      { code: "D 1", term: "Spring 2026", credits: 3, status: "IN_PROGRESS" },
    ];

    // Act and Assert
    expect([isCurrentTerm("2026 Fall"), isCurrentTerm(" fall 2026"), isCurrentTerm("2025 Fall"), isCurrentTerm(undefined)]).toEqual([
      true,
      true,
      false,
      false,
    ]);
    expect(leaveOutCurrent(list).map((x) => x.code)).toEqual(["C 1", "D 1"]);
  });
});
