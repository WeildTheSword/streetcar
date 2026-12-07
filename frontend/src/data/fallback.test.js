import { describe, expect, test } from "vitest";
import { FALLBACK_ADVISOR_DASHBOARD, FALLBACK_STUDENT } from "./fallback";

describe("the fallback student's transcript", () => {
  test("is all As, and its term notes name its own terms with one Dean's List term", () => {
    // Arrange
    const { transcript, transcriptTerms } = FALLBACK_STUDENT;

    // Act
    const grades = [...new Set(transcript.map((row) => row.grade))];
    const terms = new Set(transcript.map((row) => row.term));
    const deansList = transcriptTerms.filter((t) => t.deansList).map((t) => t.term);

    // Assert
    expect(grades).toEqual(["A"]);
    expect(transcriptTerms.every((t) => terms.has(t.term))).toBe(true);
    expect(deansList).toEqual(["Fall '24"]);
    expect(transcriptTerms[0].program).toBe(
      "Admitted program: A. B. Freeman School of Business, Bachelor of Science in Management",
    );
    expect(transcriptTerms.every((t) => t.current === null && t.cumulative === null)).toBe(true);
  });

  test("is the same in the advisor dashboard's copy", () => {
    // Arrange
    const student = FALLBACK_ADVISOR_DASHBOARD.nextStudent;

    // Act
    const { transcript, transcriptTerms } = student;

    // Assert
    expect(transcript).toEqual(FALLBACK_STUDENT.transcript);
    expect(transcriptTerms).toEqual(FALLBACK_STUDENT.transcriptTerms);
  });
});
