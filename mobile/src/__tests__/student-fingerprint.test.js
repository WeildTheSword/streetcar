import { fireEvent, screen, within } from "@testing-library/react-native";
import { STUDENT, backToRealTimers, json, mockApi, renderApp } from "../testing/renderApp";

const STUDENT_PORTAL = {
  id: "morgan",
  name: "Morgan Lee",
  major: "Finance + CS",
  year: "Junior",
  gpa: 3.7,
  targetRole: "Investment Banking Analyst",
  matchPercent: 82,
  matchBasis: "Matched on coursework and GPA — five made it.",
  matchSource: "Freeman outcomes, 2025",
  adjacentPaths: [
    { title: "Equity Research", fitPercent: 74 },
    { title: "Corporate Strategy", fitPercent: 61 },
  ],
  weeklyActions: [],
  firms: [],
  courses: [{ code: "FINE 4170", title: "Financial Modeling", why: "LBO and DCF.", instructor: "Dr. Fee", meeting: "MW 3:30", fit: "A" }],
  transcript: [
    { term: "Fall 2024", code: "FINE 3010", title: "Corporate Finance", credits: 3, grade: "A" },
    { term: "Spring 2025", code: "CMPS 1500", title: "Intro to Computer Science", credits: 4, grade: "B+" },
  ],
};

/* invented: four terms out of order, a Dean's List one with a program note, a withdrawn one,
   a transfer credit, an S, and a last term still in progress */
const BY_TERM = [
  { term: "2024 Spring", code: "CMPS-1500", title: "Intro to Computer Science", credits: 4, grade: "B+" },
  { term: "2024 Spring", code: "TIDE 1010", title: "First-Year Seminar", credits: 1, grade: "S" },
  { term: "2023 Fall", code: "FINE 3010", title: "Corporate Finance", credits: 3, grade: "A" },
  { term: "2024 Fall", code: "CMPS 4010", title: "Capstone", credits: 3, grade: "" },
  { term: "2023 Fall", code: "MATH 1210", title: "Calculus I", credits: 4, grade: "A-" },
  { term: "2024 Summer", code: "PHYS 1310", title: "General Physics", credits: 3, grade: "W" },
];
const TERM_NOTES = [
  {
    term: "2023 Fall",
    deansList: true,
    program: { change: "Admitted", school: "Freeman School of Business", degree: "Bachelor of Science in Management" },
    transferCredits: [{ institution: "Advanced Placement", hours: 3 }],
  },
  { term: "2024 Summer", withdrawnOn: "2024-06-20" },
];
const WITH_TERMS = { ...STUDENT_PORTAL, transcript: BY_TERM, transcriptTerms: TERM_NOTES };

describe("the fingerprint page", () => {
  afterEach(async () => {
    await backToRealTimers();
  });

  test("shows the four figures, the target role, the adjacent paths, the courses and the transcript", async () => {
    // Arrange
    mockApi({ "GET /students/morgan": json(STUDENT_PORTAL) });

    // Act
    await renderApp({ session: STUDENT, url: "/student-records/fingerprint" });
    await screen.findAllByTestId("transcript-row");

    // Assert
    expect(screen.getByRole("header", { name: "Fingerprint" })).toBeOnTheScreen();
    const tiles = screen.getAllByTestId("stat-tile");
    expect(tiles).toHaveLength(4);
    expect(within(tiles[0]).getByText("Finance + CS")).toBeOnTheScreen();
    expect(within(tiles[1]).getByText("Junior")).toBeOnTheScreen();
    expect(within(tiles[2]).getByText("3.70")).toBeOnTheScreen();
    expect(within(tiles[3]).getByText("82%")).toBeOnTheScreen();
    expect(screen.getByText("Matched on coursework and GPA: five made it.")).toBeOnTheScreen();
    expect(screen.getByLabelText("Equity Research, 74% fit")).toBeOnTheScreen();
    expect(screen.getByText("2 paths")).toBeOnTheScreen();
    expect(within(screen.getByTestId("fingerprint-course")).getByText("FINE 4170: Financial Modeling")).toBeOnTheScreen();
    expect(screen.getByLabelText("Fit for your target role: 4 of 5")).toBeOnTheScreen();
    expect(screen.getByText("Course")).toBeOnTheScreen();
    expect(screen.getByText("Grade")).toBeOnTheScreen();
    expect(screen.queryByText("Term")).toBeNull();
  });

  test("the transcript is split into terms in order, with a Dean's List badge on the term that earned it", async () => {
    // Arrange
    mockApi({ "GET /students/morgan": json(WITH_TERMS) });

    // Act
    await renderApp({ session: STUDENT, url: "/student-records/fingerprint" });
    const headers = await screen.findAllByTestId("transcript-term");

    // Assert
    expect(headers.map((h) => h.props.accessibilityLabel)).toEqual([
      "2023 Fall, Dean's List",
      "2024 Spring",
      "2024 Summer",
      "2024 Fall, In progress",
    ]);
    expect(screen.getAllByTestId("deans-list")).toHaveLength(1);
    expect(within(headers[0]).getByText("Dean's List")).toBeOnTheScreen();
  });

  test("program, transfer and withdrawal notes sit quietly under their terms", async () => {
    // Arrange
    mockApi({ "GET /students/morgan": json(WITH_TERMS) });

    // Act
    await renderApp({ session: STUDENT, url: "/student-records/fingerprint" });
    const sections = await screen.findAllByTestId("transcript-term-section");

    // Assert
    const notes = (section) => within(section).queryAllByTestId("transcript-note").map((n) => n.props.children);
    expect(notes(sections[0])).toEqual([
      "Admitted program: Freeman School of Business, Bachelor of Science in Management",
      "Transfer credit: Advanced Placement, 3.00 hours",
      "Transfer total: 3.00 hours",
    ]);
    expect(notes(sections[1])).toEqual([]);
    expect(notes(sections[2])).toEqual(["Withdrew from the term on June 20, 2024"]);
  });

  test("each course shows its code, grade and hours, with attempted-only hours in parentheses", async () => {
    // Arrange
    mockApi({ "GET /students/morgan": json(WITH_TERMS) });

    // Act
    await renderApp({ session: STUDENT, url: "/student-records/fingerprint" });
    const sections = await screen.findAllByTestId("transcript-term-section");

    // Assert
    const labels = (section) => within(section).getAllByTestId("transcript-row").map((r) => r.props.accessibilityLabel);
    expect(labels(sections[0])).toEqual([
      "FINE 3010 Corporate Finance, grade A, 3.00 hours",
      "MATH 1210 Calculus I, grade A-, 4.00 hours",
    ]);
    expect(labels(sections[1])[0]).toBe("CMPS 1500 Intro to Computer Science, grade B+, 4.00 hours");
    expect(labels(sections[2])).toEqual(["PHYS 1310 General Physics, grade W, 3.00 hours attempted"]);
    expect(labels(sections[3])).toEqual(["CMPS 4010 Capstone, in progress, 3.00 hours attempted"]);
    expect(within(sections[2]).getByText("(3.00)")).toBeOnTheScreen();
    expect(within(sections[3]).getByText("(3.00)")).toBeOnTheScreen();
    expect(screen.getByText("Hours")).toBeOnTheScreen();
  });

  test("each finished term closes with This term and Cumulative, and the term in progress with Cumulative only", async () => {
    // Arrange
    mockApi({ "GET /students/morgan": json(WITH_TERMS) });

    // Act
    await renderApp({ session: STUDENT, url: "/student-records/fingerprint" });
    const sections = await screen.findAllByTestId("transcript-term-section");

    // Assert: Fall is 12 + 14.68 = 26.68 over 7 (3.811), plus 3 transfer hours earned; Spring adds 13.32 over 4 and an S hour
    const fall = sections[0];
    expect(within(fall).getByTestId("transcript-this-term").props.accessibilityLabel).toBe(
      "This term: 7.00 hours earned, GPA 3.811, 7.00 quality hours · 26.68 quality points",
    );
    expect(within(fall).getByTestId("transcript-cumulative").props.accessibilityLabel).toBe(
      "Cumulative: 10.00 hours earned, GPA 3.811, 7.00 quality hours · 26.68 quality points",
    );
    expect(within(sections[1]).getByTestId("transcript-cumulative").props.accessibilityLabel).toBe(
      "Cumulative: 15.00 hours earned, GPA 3.636, 11.00 quality hours · 40.00 quality points",
    );
    expect(within(sections[2]).getByTestId("transcript-this-term").props.accessibilityLabel).toBe(
      "This term: 0.00 hours earned, No GPA, 0.00 quality hours · 0.00 quality points",
    );
    expect(within(sections[3]).queryByTestId("transcript-this-term")).toBeNull();
    expect(within(sections[3]).getByText("GPA 3.636")).toBeOnTheScreen();
  });

  test("says so when there is no transcript and no adjacent path", async () => {
    // Arrange
    mockApi({ "GET /students/morgan": json({ ...STUDENT_PORTAL, transcript: [], adjacentPaths: [] }) });

    // Act
    await renderApp({ session: STUDENT, url: "/student-records/fingerprint" });

    // Assert
    expect(await screen.findByText("No transcript on file.")).toBeOnTheScreen();
    expect(screen.getByText("No adjacent paths yet.")).toBeOnTheScreen();
  });

  test("opens from the More card on the portal, and Back returns to the portal", async () => {
    // Arrange
    mockApi({ "GET /students/morgan": json(STUDENT_PORTAL) });
    await renderApp({ session: STUDENT, url: "/student" });
    await screen.findByText("More");

    // Act
    await fireEvent.press(screen.getByRole("button", { name: "Fingerprint" }));

    // Assert
    expect(await screen.findAllByTestId("transcript-row")).toHaveLength(2);
    expect(screen).toHavePathname("/student-records/fingerprint");
    await fireEvent.press(screen.getByRole("button", { name: "Back to the portal" }));
    expect(await screen.findByText("More")).toBeOnTheScreen();
    expect(screen).toHavePathname("/student");
  });

  test("Retake fingerprint opens the onboarding", async () => {
    // Arrange
    mockApi({ "GET /students/morgan": json(STUDENT_PORTAL) });
    await renderApp({ session: STUDENT, url: "/student-records/fingerprint" });
    await screen.findAllByTestId("transcript-row");

    // Act
    await fireEvent.press(screen.getByRole("button", { name: "Retake fingerprint" }));

    // Assert
    expect(screen).toHavePathname("/onboarding");
  });
});
