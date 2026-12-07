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

/* three terms out of order, a mixed-grade one among them, and one with nothing graded yet */
const BY_TERM = [
  { term: "Spring 2025", code: "CMPS 1500", title: "Intro to Computer Science", credits: 4, grade: "B+" },
  { term: "Fall 2024", code: "FINE 3010", title: "Corporate Finance", credits: 3, grade: "A" },
  { term: "Fall 2025", code: "CMPS 4010", title: "Capstone", credits: 3, grade: "IP" },
  { term: "Fall 2024", code: "MATH 1210", title: "Calculus I", credits: 4, grade: "A-" },
];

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

  test("the transcript is split into terms in order, each headed by its credits and GPA, with the cumulative figures last", async () => {
    // Arrange
    mockApi({ "GET /students/morgan": json({ ...STUDENT_PORTAL, transcript: BY_TERM }) });

    // Act
    await renderApp({ session: STUDENT, url: "/student-records/fingerprint" });
    const headers = await screen.findAllByTestId("transcript-term");

    // Assert: Fall 2024 is (4 x 3 + 3.667 x 4) / 7 = 3.81
    expect(headers.map((h) => h.props.accessibilityLabel)).toEqual([
      "Fall 2024, 7 credits, GPA 3.81",
      "Spring 2025, 4 credits, GPA 3.33",
      "Fall 2025, 3 credits",
    ]);
    expect(within(headers[0]).getByText("Fall 2024")).toBeOnTheScreen();
    expect(within(headers[0]).getByText("7 credits · GPA 3.81")).toBeOnTheScreen();
    expect(screen.getByTestId("transcript-cumulative").props.accessibilityLabel).toBe("Cumulative, 14 credits, GPA 3.64");
  });

  test("each course sits under its own term with its credits and grade", async () => {
    // Arrange
    mockApi({ "GET /students/morgan": json({ ...STUDENT_PORTAL, transcript: BY_TERM }) });

    // Act
    await renderApp({ session: STUDENT, url: "/student-records/fingerprint" });
    const sections = await screen.findAllByTestId("transcript-term-section");

    // Assert
    const codes = (section) =>
      within(section).getAllByTestId("transcript-row").map((r) => r.props.accessibilityLabel.split(" ").slice(0, 2).join(" "));
    expect(sections.map(codes)).toEqual([["FINE 3010", "MATH 1210"], ["CMPS 1500"], ["CMPS 4010"]]);
    const math = within(sections[0]).getAllByTestId("transcript-row")[1];
    expect(math.props.accessibilityLabel).toBe("MATH 1210 Calculus I, 4 credits, grade A-");
    expect(within(math).getByText("A-")).toBeOnTheScreen();
  });

  test("a term with only ungraded courses shows its credits and no GPA", async () => {
    // Arrange
    mockApi({ "GET /students/morgan": json({ ...STUDENT_PORTAL, transcript: BY_TERM }) });

    // Act
    await renderApp({ session: STUDENT, url: "/student-records/fingerprint" });
    const headers = await screen.findAllByTestId("transcript-term");

    // Assert
    expect(within(headers[2]).getByText("3 credits")).toBeOnTheScreen();
    expect(within(headers[2]).queryByText(/GPA/)).toBeNull();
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
