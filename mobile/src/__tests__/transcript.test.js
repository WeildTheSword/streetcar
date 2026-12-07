import { formatGpa, gpa, gradePoints, termCredits, transcriptByTerm } from "../lib/transcript";

const row = (term, code, credits, grade) => ({ term, code, title: `${code} title`, credits, grade });

describe("the transcript by term", () => {
  test("grades take their points from Tulane's 4.0 scale, and W, P, IP and a blank count for none", () => {
    // Arrange
    const grades = ["A", "A-", "B+", "B", "B-", "C+", "C", "C-", "D+", "D", "D-", "F", "a−", "A+"];

    // Act
    const points = grades.map(gradePoints);
    const uncounted = ["W", "P", "IP", "", null, undefined].map(gradePoints);

    // Assert
    expect(points).toEqual([4, 3.667, 3.333, 3, 2.667, 2.333, 2, 1.667, 1.333, 1, 0.667, 0, 3.667, 4]);
    expect(uncounted).toEqual([null, null, null, null, null, null]);
  });

  test("the GPA is weighted by credits over the graded courses only", () => {
    // Arrange: an A in 3 credits, an A- in 4, a B+ in 4, and a pass and a withdrawal that do not count
    const courses = [
      row("Fall 2024", "FINE 3010", 3, "A"),
      row("Fall 2024", "MATH 1210", 4, "A-"),
      row("Fall 2024", "CMPS 1500", 4, "B+"),
      row("Fall 2024", "TIDE 1010", 1, "P"),
      row("Fall 2024", "HIST 1010", 3, "W"),
    ];

    // Act
    const result = gpa(courses);

    // Assert: (4 x 3 + 3.667 x 4 + 3.333 x 4) / 11
    expect(result).toBeCloseTo(40 / 11, 6);
    expect(formatGpa(result)).toBe("3.64");
  });

  test("courses with nothing graded have no GPA", () => {
    // Arrange
    const courses = [row("Fall 2025", "CMPS 4010", 3, "IP"), row("Fall 2025", "TIDE 1010", 1, "P")];

    // Act
    const result = gpa(courses);

    // Assert
    expect(result).toBeNull();
    expect(formatGpa(result)).toBeNull();
  });

  test("terms come oldest first with their courses, credits and GPA, then the cumulative figures", () => {
    // Arrange: the terms out of order, in both the "Fall '23" and the "Fall 2024" spelling
    const transcript = [
      row("Spring '24", "MATH 1220", 4, "B+"),
      row("Fall '23", "ACCN 2010", 3, "A"),
      row("Fall 2024", "CMPS 4010", 3, "IP"),
      row("Fall '23", "CMPS 1500", 4, "A-"),
      row("Spring '24", "HIST 1010", 3, "W"),
    ];

    // Act
    const { terms, credits, gpa: cumulative } = transcriptByTerm(transcript);

    // Assert
    expect(terms.map((t) => t.term)).toEqual(["Fall '23", "Spring '24", "Fall 2024"]);
    expect(terms[0].courses.map((c) => c.code)).toEqual(["ACCN 2010", "CMPS 1500"]);
    expect(terms.map((t) => t.credits)).toEqual([7, 4, 3]);
    expect(terms.map((t) => formatGpa(t.gpa))).toEqual(["3.81", "3.33", null]);
    expect(credits).toBe(14);
    expect(formatGpa(cumulative)).toBe("3.64");
  });

  test("a term with no year keeps its place after the dated ones, and a withdrawal carries no credits", () => {
    // Arrange
    const transcript = [row("Transfer", "ENGL 1010", 3, "P"), row("Fall 2024", "FINE 3010", 3, "A")];

    // Act
    const { terms } = transcriptByTerm(transcript);

    // Assert
    expect(terms.map((t) => t.term)).toEqual(["Fall 2024", "Transfer"]);
    expect(termCredits([row("Fall 2024", "HIST 1010", 3, "W"), row("Fall 2024", "FINE 3010", 3, "A")])).toBe(3);
  });

  test("an all-A transcript is a 4.00", () => {
    // Arrange
    const transcript = [row("Fall '23", "ACCN 2010", 3, "A"), row("Spring '24", "CMPS 2200", 4, "A")];

    // Act
    const { gpa: cumulative } = transcriptByTerm(transcript);

    // Assert
    expect(formatGpa(cumulative)).toBe("4.00");
  });
});
