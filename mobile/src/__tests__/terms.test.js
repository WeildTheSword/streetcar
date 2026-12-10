import {
  CURRENT_TERM,
  PLANNING_TERM,
  coursesIn,
  latestProfile,
  nowCourses,
  plannedEntries,
  profileCodes,
  resolveTerm,
  termCode,
  termMeta,
  termName,
  termsFor,
  updatePastCoursesHref,
} from "../lib/terms";
import { partOfDay } from "../lib/greeting";

// Ported from frontend/src/lib/terms.test.js, case for case.
// GET /me/completed-courses, the student's record from the transcript saved at onboarding.
const RECORD = [
  { code: "FINE 3010", title: "Financial Management", term: "Spring 2025", grade: "A", credits: 3, status: "COMPLETED", inCatalogue: true },
  { code: "MATH 1220", title: "Calculus II", term: "Spring 2025", grade: "B+", credits: 4, status: "COMPLETED", inCatalogue: false },
  { code: "ECON 1010", title: "Principles of Economics", term: "Fall 2024", grade: null, credits: 3, status: "TRANSFER", inCatalogue: true },
  { code: "CMPS 3300", title: "Software Studio", term: "2026 Fall", grade: null, credits: 3, status: "IN_PROGRESS", inCatalogue: true },
  { code: "FINE 4110", title: "Investments in Equities", term: "Fall 2026", grade: null, credits: 3, status: "IN_PROGRESS", inCatalogue: true },
  { code: "ACCN 2010", title: "Financial Accounting", term: "2025 Fall", grade: "A", credits: 3, status: "COMPLETED", inCatalogue: true },
];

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

  test.each([
    ["2026 Fall", "Fall 2026"],
    ["fall 2026", "Fall 2026"],
    [" Spring 2025 ", "Spring 2025"],
    ["Transfer credit", "Transfer credit"],
  ])("termName reads %s as %s", (text, name) => {
    // Arrange + Act
    const read = termName(text);

    // Assert
    expect(read).toBe(name);
  });

  test.each([
    ["Spring 2025", "202510"],
    ["Summer 2025", "202520"],
    ["Fall 2024", "202430"],
    ["Winter 2026", "winter-2026"],
  ])("termCode gives %s the code %s", (name, code) => {
    // Arrange + Act
    const made = termCode(name);

    // Assert
    expect(made).toBe(code);
  });

  test("termsFor lists planning, then now, then the record's past terms newest first", () => {
    // Arrange + Act
    const terms = termsFor(RECORD);

    // Assert
    expect(terms).toEqual([
      { code: "202710", name: "Spring 2027", kind: "planning" },
      { code: "202630", name: "Fall 2026", kind: "now" },
      { code: "202530", name: "Fall 2025", kind: "past" },
      { code: "202510", name: "Spring 2025", kind: "past" },
      { code: "202430", name: "Fall 2024", kind: "past" },
    ]);
  });

  test("termsFor with no record has only planning and now", () => {
    // Arrange + Act
    const terms = termsFor(undefined);

    // Assert
    expect(terms.map((t) => t.kind)).toEqual(["planning", "now"]);
  });

  test("resolveTerm finds a listed term, and names a past code the record has not given yet", () => {
    // Arrange
    const terms = termsFor(RECORD);

    // Act
    const listed = resolveTerm("202510", terms);
    const unlisted = resolveTerm("202310", terms);
    const slug = resolveTerm("winter-2026", terms);
    const planning = resolveTerm("202710", []);

    // Assert
    expect(listed).toEqual({ code: "202510", name: "Spring 2025", kind: "past" });
    expect(unlisted).toEqual({ code: "202310", name: "Spring 2023", kind: "past" });
    expect(slug).toEqual({ code: "winter-2026", name: "Winter 2026", kind: "past" });
    expect(planning).toEqual({ ...PLANNING_TERM, kind: "planning" });
  });

  test("coursesIn keeps the record's courses for one term, however the term is written", () => {
    // Arrange + Act
    const fall = coursesIn(RECORD, { code: "202630", name: "Fall 2026" });

    // Assert
    expect(fall.map((c) => c.code)).toEqual(["CMPS 3300", "FINE 4110"]);
  });

  test("nowCourses are this term's courses in progress, and plannedEntries leave them out", () => {
    // Arrange
    const saved = [{ code: "FINE 4110", crn: "1" }, { code: "FINE 4170", crn: "2" }];

    // Act
    const now = nowCourses(RECORD);
    const planned = plannedEntries(saved, RECORD);

    // Assert
    expect(now.map((c) => c.code)).toEqual(["CMPS 3300", "FINE 4110"]);
    expect(planned).toEqual([{ code: "FINE 4170", crn: "2" }]);
  });

  test("termMeta gives planning its saved count, now its courses, a past term its credits, GPA and tags", () => {
    // Arrange
    const terms = termsFor(RECORD);
    const planned = [{ code: "FINE 4170", credits: 3 }, { code: "ACCN 4130", credits: 3 }];
    const withOpenTerm = [
      ...RECORD,
      { code: "PSYC 1000", title: "Intro", term: "Fall 2023", grade: null, credits: 3, status: "IN_PROGRESS" },
    ];

    // Act
    const planning = termMeta(terms[0], RECORD, planned);
    const now = termMeta(terms[1], RECORD, planned);
    const spring = termMeta(terms[3], RECORD, planned);
    const fall2024 = termMeta(terms[4], RECORD, planned);
    const fall2023 = termMeta({ code: "202330", name: "Fall 2023", kind: "past" }, withOpenTerm, planned);

    // Assert
    expect(planning).toEqual({ meta: "2 saved, 6 credits", tags: [] });
    expect(now).toEqual({ meta: "2 courses, 6 credits", tags: [] });
    expect(spring).toEqual({ meta: "7 credits · GPA 3.62", tags: [] });
    expect(fall2024).toEqual({ meta: "3 credits · no term GPA", tags: ["Transfer"] });
    expect(fall2023).toEqual({ meta: "0 credits · no term GPA", tags: ["In progress"] });
  });

  test("latestProfile is the newest submission, and profileCodes its completed courses", () => {
    // Arrange
    const submissions = [
      { id: 1, completedCourses: "FINE 3010", createdAt: "2026-09-01T12:00:00Z" },
      { id: 2, completedCourses: "fine-3010, MATH 1220 ,", createdAt: "2026-11-01T12:00:00Z" },
    ];

    // Act
    const latest = latestProfile(submissions);

    // Assert
    expect(latest.id).toBe(2);
    expect(profileCodes(latest)).toEqual(["fine-3010", "MATH 1220"]);
    expect(profileCodes(undefined)).toEqual([]);
  });

  test("Update past courses goes to the transcript step and comes back to this term's schedule", () => {
    // Arrange + Act
    const href = updatePastCoursesHref("202510");

    // Assert
    expect(href).toBe(
      `/onboarding?step=transcript&return=${encodeURIComponent("/student/courses?term=202510&tab=schedule")}`,
    );
  });
});

describe("partOfDay", () => {
  test.each([
    [11, 59, "MORNING"],
    [12, 0, "AFTERNOON"],
    [16, 59, "AFTERNOON"],
    [17, 0, "EVENING"],
  ])("at %i:%i it is %s", (hour, minute, part) => {
    // Arrange
    const now = new Date(2026, 11, 9, hour, minute);

    // Act
    const read = partOfDay(now);

    // Assert
    expect(read).toBe(part);
  });
});
