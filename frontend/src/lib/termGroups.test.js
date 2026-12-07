import { describe, expect, test } from "vitest";
import { gpaLabel, inTermOrder, termGpa, termGroups } from "./termGroups";

const course = (code, term, extra = {}) => ({
  code,
  title: `${code} title`,
  term,
  grade: "A",
  credits: 3,
  status: "COMPLETED",
  ...extra,
});

const totalsRow = (earnedHours, gpa) => ({ earnedHours, qualityHours: earnedHours, qualityPoints: earnedHours * gpa, gpa });

describe("a term's GPA", () => {
  test("is credit-weighted on the 4.0 scale and skips W, P, blank, in-progress and transfer courses", () => {
    // Arrange
    const courses = [
      course("AAAA 1000", "Fall 2024", { grade: "A-", credits: 3 }),
      course("BBBB 1000", "Fall 2024", { grade: "C+", credits: 1 }),
      course("CCCC 1000", "Fall 2024", { grade: "W" }),
      course("DDDD 1000", "Fall 2024", { grade: "P" }),
      course("FFFF 1000", "Fall 2024", { grade: null }),
      course("GGGG 1000", "Fall 2024", { grade: "A", status: "IN_PROGRESS" }),
      course("HHHH 1000", "Fall 2024", { grade: "A", status: "TRANSFER" }),
    ];

    // Act
    const gpa = termGpa(courses);

    // Assert
    expect(gpa).toBeCloseTo((3.67 * 3 + 2.33 * 1) / 4, 6);
  });

  test("is null when nothing is graded, and prints to three places", () => {
    // Act and Assert
    expect(termGpa([course("AAAA 1000", "Fall 2024", { grade: "P" })])).toBeNull();
    expect(gpaLabel(3.5)).toBe("GPA 3.500");
  });
});

describe("a transcript's terms", () => {
  test("courses come back newest term first, each term's courses together", () => {
    // Arrange
    const courses = [
      course("FINE 3010", "2024 Fall"),
      course("CMPS 2200", "2025 Spring"),
      course("ACCT 2010", "2024 Fall"),
    ];

    // Act
    const ordered = inTermOrder(courses).map((c) => c.code);

    // Assert
    expect(ordered).toEqual(["CMPS 2200", "FINE 3010", "ACCT 2010"]);
  });

  test("printed totals and notes win, and a term with none printed has its totals computed", () => {
    // Arrange
    const courses = [course("FINE 3010", "2024 Fall"), course("ACCT 2010", "2023 Fall", { grade: "B" })];
    const terms = [
      { term: "2024 Fall", deansList: true, program: "Sample program", transferCredits: [], current: totalsRow(3, 3.9), cumulative: totalsRow(6, 3.6) },
    ];

    // Act
    const [fall24, fall23] = termGroups(courses, terms);

    // Assert
    expect(fall24).toMatchObject({ term: "2024 Fall", deansList: true, program: "Sample program", thisTerm: { hours: 3, gpa: 3.9 } });
    expect(fall23).toMatchObject({ term: "2023 Fall", deansList: false, thisTerm: { hours: 3, gpa: 3 }, cumulative: { hours: 3, gpa: 3 } });
  });
});
