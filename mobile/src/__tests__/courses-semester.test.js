import { fireEvent, screen, waitFor, within } from "@testing-library/react-native";
import { router } from "expo-router";
import { STUDENT, backToRealTimers, bodiesSent, json, mockApi, renderApp } from "../testing/renderApp";

/* The student's record: two courses in progress this term, a past term with grades, a transfer term. */
const taken = (code, title, term, credits, grade, extra = {}) => ({
  code,
  title,
  term,
  credits,
  grade,
  status: "COMPLETED",
  inCatalogue: true,
  ...extra,
});
const RECORD = [
  taken("FINE 4110", "Investments in Equities", "Fall 2026", 3, null, { status: "IN_PROGRESS" }),
  taken("MATH 2170", "Linear Algebra", "Fall 2026", 3, null, { status: "IN_PROGRESS" }),
  taken("FINE 3010", "Financial Management", "Spring 2025", 3, "A"),
  taken("MATH 1220", "Calculus II", "Spring 2025", 4, "B+"),
  taken("PSYC 1000", "Intro to Psychology", "Spring 2025", 3, "A", { inCatalogue: false }),
  taken("ECON 1010", "Microeconomics", "Fall 2025", 3, null, { status: "TRANSFER" }),
];

const entry = (code, title, meeting, crn, extra = {}) => ({
  code,
  title,
  credits: 3,
  instructor: "Dr. Roux",
  meeting,
  section: crn ? "01" : null,
  crn,
  rating: null,
  ...extra,
});
/* two saved for Spring 2027, and the two courses being taken now with their sections */
const SAVED = [
  entry("FINE 4170", "Financial Modeling", "MW 3:30-4:45 pm", "111", {
    rating: { score: 4.4, count: 5, difficulty: 2.4, wouldTakeAgain: 83, url: "https://www.ratemyprofessors.com/professor/1" },
  }),
  entry("ACCN 4130", "Financial Statement Analysis", "TR 9:30-10:45 am", "222"),
  entry("FINE 4110", "Investments in Equities", "MWF 10:00-10:50 am", "333", { instructor: "Landon J Ross" }),
  entry("MATH 2170", "Linear Algebra", "MWF 1:00-1:50 pm", "444"),
];

const section = (crn, sec, instructor, meeting, location, rating = null) => ({ crn, section: sec, instructor, meeting, location, rating });
const FALL = [
  {
    code: "FINE 4110",
    title: "Investments in Equities",
    credits: 3,
    creditsText: "3",
    description: "Equity valuation.",
    term: "Fall 2026",
    sections: [section("333", "01", "Landon J Ross", "MWF 10:00-10:50 am", "Goldring 210")],
  },
  {
    code: "FINE 3010",
    title: "Financial Management",
    credits: 3,
    creditsText: "3",
    description: "Capital budgeting, mergers and acquisitions.",
    term: "Fall 2026",
    sections: [
      section("501", "01", "Mark M McNabb", "MWF 10:00-10:50 am", "Goldring 210", { score: 4.6, count: 82, difficulty: 3.1, wouldTakeAgain: 90, url: "https://www.ratemyprofessors.com/professor/2" }),
      section("502", "02", "Kimberly Rogers", "TR 5:00-6:15 pm", "Goldring 120"),
    ],
  },
];
const SPRING = [
  {
    code: "ECON 3330",
    title: "Money and Banking",
    credits: 3,
    creditsText: "3",
    description: "Banks and central banks.",
    term: "Spring 2027",
    sections: [
      section("701", "01", "Lisa Wei", "TR 11:00 am-12:15 pm", "Tilton 301"),
      section("702", "02", "Lisa Wei", "MW 2:00-3:15 pm", "Tilton 301"),
    ],
  },
];
const PORTAL = {
  courses: [
    { code: "FINE 4170", title: "Financial Modeling", fit: "A+", why: "Pro-forma forecasting.", meeting: "MW 3:30-4:45 pm", crn: "111", credits: 3, instructor: "Dr. Roux", section: "01", rating: null },
    { code: "ECON 3330", title: "Money and Banking", fit: "B", why: "How banks fund themselves.", meeting: "TR 11:00 am-12:15 pm", crn: "701", credits: 3, instructor: "Lisa Wei", section: "01", rating: null },
  ],
};
const PROFILE = { id: 7, createdAt: "2026-11-12T15:30:00Z", completedCourses: "FINE 3010, MATH 1220" };

/** The server for a student with RECORD, SAVED and both catalogues; `extra` adds or replaces routes. */
function server(extra = {}) {
  return mockApi({
    "GET /me/completed-courses": json(RECORD),
    "GET /me/schedule": json(SAVED),
    "GET /courses": json([{ id: 1, code: "FINE 3010", title: "Financial Management", description: "Valuation." }]),
    "GET /submissions": json([PROFILE]),
    "GET /students/morgan": json(PORTAL),
    "GET /catalog?q=&limit=50&term=202630": json(FALL),
    "GET /catalog?q=&limit=50&term=202710": json(SPRING),
    "GET /me/classmates?keys=333,501,502": json({}),
    "GET /me/classmates?keys=701,702": json({}),
    "GET /me/classmates?keys=111,222": json({}),
    ...extra,
  });
}

const segment = (name) => screen.getByRole("button", { name });
const selected = (element) => element.props.accessibilityState?.selected;

describe("Courses, with one semester picker", () => {
  afterEach(async () => {
    await backToRealTimers();
  });

  test("the header names the page, offers Catalogue and My schedule, and shows the chosen term with its tag", async () => {
    // Arrange
    server();

    // Act
    await renderApp({ session: STUDENT, url: "/student/courses" });

    // Assert
    expect(await screen.findByRole("header", { name: "COURSES." })).toBeOnTheScreen();
    expect(screen.getByText("THE CATALOGUE, YOUR SCHEDULE AND YOUR RECORD IN ONE PLACE.")).toBeOnTheScreen();
    expect(selected(segment("Catalogue"))).toBe(true);
    expect(selected(segment("My schedule"))).toBe(false);
    expect(screen.getByText("Semester")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Semester: Fall 2026, NOW" })).toBeOnTheScreen();
  });

  test("My schedule on the segmented control sets ?tab=schedule", async () => {
    // Arrange
    server();
    await renderApp({ session: STUDENT, url: "/student/courses" });

    // Act
    await fireEvent.press(await screen.findByRole("button", { name: "My schedule" }));

    // Assert
    await waitFor(() => expect(screen).toHaveSearchParams({ tab: "schedule" }));
    expect(selected(segment("My schedule"))).toBe(true);
  });

  test("the picker lists upcoming, current and past terms with what the record says, the chosen one ticked", async () => {
    // Arrange
    server();
    await renderApp({ session: STUDENT, url: "/student/courses" });
    await screen.findByText("FINE 4110 · Investments in Equities");

    // Act
    await fireEvent.press(screen.getByRole("button", { name: "Semester: Fall 2026, NOW" }));

    // Assert
    const sheet = await screen.findByTestId("semester-sheet");
    expect(screen.getByRole("header", { name: "Semester" })).toBeOnTheScreen();
    expect(within(sheet).getByText("Upcoming")).toBeOnTheScreen();
    expect(within(sheet).getByText("Current")).toBeOnTheScreen();
    expect(within(sheet).getByText("Past")).toBeOnTheScreen();
    const spring = within(sheet).getByRole("button", { name: /^Spring 2027, PLANNING/ });
    expect(within(spring).getByText("2 saved, 6 credits")).toBeOnTheScreen();
    const fall = within(sheet).getByRole("button", { name: /^Fall 2026, NOW/ });
    expect(within(fall).getByText("2 courses, 6 credits")).toBeOnTheScreen();
    expect(selected(fall)).toBe(true);
    expect(within(fall).getByTestId("semester-tick")).toBeOnTheScreen();
    expect(within(spring).queryByTestId("semester-tick")).toBeNull();
    const past = within(sheet).getByRole("button", { name: /^Spring 2025, TAKEN/ });
    expect(within(past).getByText("10 credits · GPA 3.73")).toBeOnTheScreen();
    const transfer = within(sheet).getByRole("button", { name: /^Fall 2025, TAKEN/ });
    expect(within(transfer).getByText("3 credits · no term GPA")).toBeOnTheScreen();
    expect(within(transfer).getByText("Transfer")).toBeOnTheScreen();
    expect(within(sheet).getByText("Hearts show only on terms you have not taken.")).toBeOnTheScreen();
  });

  test("choosing a term in the picker sets ?term= and closes it", async () => {
    // Arrange
    server();
    await renderApp({ session: STUDENT, url: "/student/courses" });
    await fireEvent.press(await screen.findByRole("button", { name: "Semester: Fall 2026, NOW" }));

    // Act
    await fireEvent.press(within(await screen.findByTestId("semester-sheet")).getByRole("button", { name: /^Spring 2027, PLANNING/ }));

    // Assert
    await waitFor(() => expect(screen).toHaveSearchParams({ term: "202710", tab: "catalogue" }));
    expect(await screen.findByRole("button", { name: "Semester: Spring 2027, PLANNING" })).toBeOnTheScreen();
    expect(screen.queryByTestId("semester-sheet")).toBeNull();
  });

  test("a record with no past terms says so in the picker and offers Update past courses", async () => {
    // Arrange
    server({ "GET /me/completed-courses": json([]) });
    await renderApp({ session: STUDENT, url: "/student/courses" });

    // Act
    await fireEvent.press(await screen.findByRole("button", { name: "Semester: Fall 2026, NOW" }));

    // Assert
    const sheet = await screen.findByTestId("semester-sheet");
    expect(within(sheet).getByText("No past terms on file.")).toBeOnTheScreen();
    expect(within(sheet).getByRole("link", { name: "Update past courses" })).toBeOnTheScreen();
  });

  test("on Catalogue, a one-line My schedule row sums up the term, and Open switches to My schedule", async () => {
    // Arrange
    server();
    await renderApp({ session: STUDENT, url: "/student/courses" });
    const row = await screen.findByTestId("schedule-row");

    // Act
    await waitFor(() => expect(within(row).getByText("2 in progress, 6 credits")).toBeOnTheScreen());
    expect(within(row).getByText("My schedule · Fall 2026")).toBeOnTheScreen();
    await fireEvent.press(within(row).getByRole("button", { name: "Open" }));

    // Assert
    await waitFor(() => expect(screen).toHaveSearchParams({ tab: "schedule" }));
    expect(screen.queryByTestId("schedule-row")).toBeNull();
  });

  test("the current term's catalogue is to browse: a note, no hearts, and the source line", async () => {
    // Arrange
    server();

    // Act
    await renderApp({ session: STUDENT, url: "/student/courses" });
    await screen.findByText("FINE 4110 · Investments in Equities");

    // Assert
    expect(screen.getByPlaceholderText("Search Fall 2026 sections")).toBeOnTheScreen();
    expect(selected(screen.getByRole("button", { name: "All" }))).toBe(true);
    expect(selected(screen.getByRole("button", { name: "Core list" }))).toBe(false);
    expect(screen.getByTestId("browse-note")).toHaveTextContent(
      "Fall 2026 is under way, so this list is to browse. To plan with hearts, choose Spring 2027.",
      { exact: false },
    );
    expect(screen.getByText("Fall 2026 · from tulanecourses.com")).toBeOnTheScreen();
    expect(screen.queryByTestId("recommended-strip")).toBeNull();
    expect(screen.queryByRole("togglebutton")).toBeNull();
  });

  test("Spring 2027 in the browse note opens the planning catalogue", async () => {
    // Arrange
    server();
    await renderApp({ session: STUDENT, url: "/student/courses" });
    const note = await screen.findByTestId("browse-note");

    // Act
    await fireEvent.press(within(note).getByRole("link", { name: "Spring 2027" }));

    // Assert
    await waitFor(() => expect(screen).toHaveSearchParams({ term: "202710", tab: "catalogue" }));
  });

  test("Core list keeps only the graded course table's courses in the term's catalogue", async () => {
    // Arrange
    const fetchMock = server({ "GET /catalog?q=FINE%203010&limit=50&term=202630": json([FALL[1]]) });
    await renderApp({ session: STUDENT, url: "/student/courses" });
    await screen.findByText("FINE 4110 · Investments in Equities");

    // Act
    await fireEvent.press(screen.getByRole("button", { name: "Core list" }));

    // Assert
    await waitFor(() => expect(screen.queryByText("FINE 4110 · Investments in Equities")).toBeNull());
    expect(screen.getByText("FINE 3010 · Financial Management")).toBeOnTheScreen();
    expect(fetchMock).toHaveBeenCalledWith("http://api.test/catalog?q=FINE%203010&limit=50&term=202630", expect.anything());
  });

  test("the planning catalogue leads with Recommended for you, whose hearts save to the schedule", async () => {
    // Arrange
    const fetchMock = server({
      "GET /me/schedule": json([]),
      "POST /me/schedule": (init) => json(JSON.parse(init.body), 201),
      "GET /me/classmates?keys=701": json({}),
    });
    await renderApp({ session: STUDENT, url: "/student/courses?term=202710&tab=catalogue" });
    const strip = await screen.findByTestId("recommended-strip");

    // Act
    await fireEvent.press(await within(strip).findByRole("togglebutton", { name: "Save ECON 3330 to your schedule" }));

    // Assert
    expect(within(screen.getByTestId("tour-target-recommended")).getByTestId("recommended-strip")).toBeOnTheScreen();
    expect(screen.getByText("Recommended for you · Spring 2027")).toBeOnTheScreen();
    expect(within(strip).getByText("Pro-forma forecasting.")).toBeOnTheScreen();
    expect(within(strip).getByText("TR 11:00 am-12:15 pm")).toBeOnTheScreen();
    expect(within(strip).getAllByLabelText(/^Fit for your target role/)).toHaveLength(2);
    await waitFor(() => expect(screen.getByText("1 already saved")).toBeOnTheScreen());
    expect(bodiesSent(fetchMock, "POST", "/me/schedule")).toEqual([
      { code: "ECON 3330", title: "Money and Banking", credits: 3, instructor: "Lisa Wei", meeting: "TR 11:00 am-12:15 pm", section: "01", crn: "701", rating: null },
    ]);
    expect(screen.queryByTestId("browse-note")).toBeNull();
    expect(screen.getByPlaceholderText("Search Spring 2027 sections")).toBeOnTheScreen();
  });

  test("the planning catalogue's schedule row counts what is saved and any clash", async () => {
    // Arrange
    server();

    // Act
    await renderApp({ session: STUDENT, url: "/student/courses?term=202710" });
    const row = await screen.findByTestId("schedule-row");

    // Assert
    expect(within(row).getByText("My schedule · Spring 2027")).toBeOnTheScreen();
    await waitFor(() => expect(within(row).getByText("2 saved, no clashes")).toBeOnTheScreen());
  });

  test("until Spring 2027 is published, its catalogue shows Fall 2026 and says so", async () => {
    // Arrange
    server({
      "GET /catalog?q=&limit=50&term=202710": json([]),
    });

    // Act
    await renderApp({ session: STUDENT, url: "/student/courses?term=202710" });

    // Assert
    expect(await screen.findByText("Spring 2027 courses are not in yet. Fall 2026 is shown until they are.")).toBeOnTheScreen();
    expect(await screen.findByText("FINE 4110 · Investments in Equities")).toBeOnTheScreen();
    expect(screen.getByText("Fall 2026 · from tulanecourses.com")).toBeOnTheScreen();
  });

  test("a course pressed opens with its Completed pill, credits, description and sections", async () => {
    // Arrange
    server();
    await renderApp({ session: STUDENT, url: "/student/courses" });
    const row = await screen.findByRole("button", { name: "FINE 3010 · Financial Management" });

    // Act
    await fireEvent.press(row);

    // Assert
    const course = screen.getByTestId("course-FINE 3010");
    expect(within(course).getByText("Completed")).toBeOnTheScreen();
    expect(within(course).getByText("3 credits")).toBeOnTheScreen();
    expect(within(course).getByText("Capital budgeting, mergers and acquisitions.")).toBeOnTheScreen();
    expect(within(course).getByText("Section 01")).toBeOnTheScreen();
    expect(within(course).getByText("Mark M McNabb · MWF 10:00-10:50 am · Goldring 210")).toBeOnTheScreen();
    expect(within(course).getByText("4.6 RMP · 82 ratings · difficulty 3.1")).toBeOnTheScreen();
    expect(within(course).getByText("No RMP rating")).toBeOnTheScreen();
    expect(within(course).queryByRole("togglebutton")).toBeNull();
  });

  test("on the planning term an open course's sections carry hearts", async () => {
    // Arrange
    server({ "GET /me/schedule": json([]) });
    await renderApp({ session: STUDENT, url: "/student/courses?term=202710" });

    // Act
    await fireEvent.press(await screen.findByRole("button", { name: "ECON 3330 · Money and Banking" }));

    // Assert
    expect(screen.getByRole("togglebutton", { name: "Save ECON 3330 section 01 to your schedule" })).toBeOnTheScreen();
    expect(screen.getByRole("togglebutton", { name: "Save ECON 3330 section 02 to your schedule" })).toBeOnTheScreen();
  });

  test("a course still in progress this term is marked In progress in the list", async () => {
    // Arrange
    server();

    // Act
    await renderApp({ session: STUDENT, url: "/student/courses" });
    const row = await screen.findByTestId("course-FINE 4110");

    // Assert
    await waitFor(() => expect(within(row).getByText("In progress")).toBeOnTheScreen());
    expect(within(row).getByText("Landon J Ross · MWF 10:00-10:50 am")).toBeOnTheScreen();
  });

  test("My schedule for the planning term shows a clash, the week with its keys, and the saved list", async () => {
    // Arrange
    server({
      "GET /me/schedule": json([...SAVED, entry("ECON 3330", "Money and Banking", "TR 10:00-11:15 am", "701", { instructor: "Lisa Wei" })]),
      "GET /me/classmates?keys=111,222,701": json({}),
    });

    // Act
    await renderApp({ session: STUDENT, url: "/student/courses?term=202710&tab=schedule" });

    // Assert
    const alert = await screen.findByRole("alert");
    expect(within(alert).getByText("Time conflict")).toBeOnTheScreen();
    expect(within(alert).getByText("ACCN 4130 overlaps ECON 3330")).toBeOnTheScreen();
    expect(screen.getByText("My schedule · Spring 2027")).toBeOnTheScreen();
    expect(screen.getByText("3 saved, 1 clash")).toBeOnTheScreen();
    expect(screen.getByLabelText("FINE 4170, Monday, 3:30 pm to 4:45 pm")).toBeOnTheScreen();
    expect(screen.getByTestId("week-key-Saved")).toBeOnTheScreen();
    expect(screen.getByTestId("week-key-Clashes")).toBeOnTheScreen();
    expect(screen.getByText("3 courses, 9 credits")).toBeOnTheScreen();
    expect(screen.getAllByTestId("schedule-item")).toHaveLength(3);
    expect(screen.getByText("4.4 RMP · 5 ratings · difficulty 2.4")).toBeOnTheScreen();
    expect(screen.getByRole("togglebutton", { name: "Remove FINE 4170 from your schedule" }).props.accessibilityState).toEqual({ checked: true });
    /* the two courses being taken now are not planned for next term */
    expect(screen.queryByText("FINE 4110 · Investments in Equities")).toBeNull();
  });

  test("My schedule for the planning term with nothing saved says to heart a course", async () => {
    // Arrange
    server({ "GET /me/schedule": json([]) });

    // Act
    await renderApp({ session: STUDENT, url: "/student/courses?term=202710&tab=schedule" });

    // Assert
    expect(await screen.findByText("Heart a course to plan it.")).toBeOnTheScreen();
    expect(screen.queryByTestId("week-grid")).toBeNull();
  });

  test("a saved course with no time offers Choose your section from that term's catalogue", async () => {
    // Arrange
    server({
      "GET /me/schedule": json([entry("ECON 3330", "Money and Banking", null, null, { instructor: null })]),
      "GET /me/classmates?keys=ECON%203330": json({}),
      "GET /catalog?q=ECON%203330&limit=10&term=202710": json(SPRING),
    });
    await renderApp({ session: STUDENT, url: "/student/courses?term=202710&tab=schedule" });

    // Act
    await fireEvent.press(await screen.findByRole("button", { name: "Choose your section" }));

    // Assert
    expect(screen.getByText("Time to be announced")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "TR 11:00 am-12:15 pm · Lisa Wei" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "MW 2:00-3:15 pm · Lisa Wei" })).toBeOnTheScreen();
  });

  test("My schedule for the current term shows the courses in progress, with no hearts", async () => {
    // Arrange
    server();

    // Act
    await renderApp({ session: STUDENT, url: "/student/courses?tab=schedule" });

    // Assert
    expect(await screen.findByText("Enrolled · Fall 2026")).toBeOnTheScreen();
    expect(screen.getByText("My schedule · Fall 2026")).toBeOnTheScreen();
    await waitFor(() => expect(screen.getByLabelText("FINE 4110, Monday, 10:00 am to 10:50 am")).toBeOnTheScreen());
    expect(screen.getByTestId("week-key-Enrolled, in progress")).toBeOnTheScreen();
    expect(screen.queryByLabelText(/^FINE 4170, /)).toBeNull();
    expect(screen.getByText("FINE 4110 · Investments in Equities")).toBeOnTheScreen();
    expect(screen.getByText("Landon J Ross · MWF 10:00-10:50 am")).toBeOnTheScreen();
    expect(screen.getAllByText("In progress")).toHaveLength(2);
    expect(screen.queryByRole("togglebutton")).toBeNull();
  });

  test("a past term is the record read only: grades, credits, term GPA, and no week grid", async () => {
    // Arrange
    server();

    // Act
    await renderApp({ session: STUDENT, url: "/student/courses?term=202510&tab=schedule" });

    // Assert
    expect(await screen.findByText("Taken · Spring 2025")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Semester: Spring 2025, TAKEN" })).toBeOnTheScreen();
    expect(screen.getByText("Class times are not on file for past terms.")).toBeOnTheScreen();
    expect(screen.queryByTestId("week-grid")).toBeNull();
    const rows = screen.getAllByTestId("past-course");
    expect(rows).toHaveLength(3);
    expect(within(rows[1]).getByText("MATH 1220 · Calculus II")).toBeOnTheScreen();
    expect(within(rows[1]).getByText("4 cr")).toBeOnTheScreen();
    expect(within(rows[1]).getByText("B+")).toBeOnTheScreen();
    expect(within(rows[2]).getByText("Not in the catalogue")).toBeOnTheScreen();
    expect(within(rows[0]).queryByText("Not in the catalogue")).toBeNull();
    expect(screen.getByTestId("term-credits")).toHaveTextContent("10credits");
    expect(screen.getByTestId("term-gpa")).toHaveTextContent("3.73term GPA");
    expect(screen.getByText("Checked against your academic profile")).toBeOnTheScreen();
    expect(await screen.findByText(/Not on it yet: PSYC 1000\.$/)).toBeOnTheScreen();
    expect(screen.queryByRole("togglebutton")).toBeNull();
  });

  test("Update past courses on a past term opens the transcript step, coming back to that term", async () => {
    // Arrange
    server();
    await renderApp({ session: STUDENT, url: "/student/courses?term=202510&tab=schedule" });

    // Act
    await fireEvent.press(await screen.findByRole("button", { name: "Update past courses" }));

    // Assert
    await waitFor(() => expect(screen).toHavePathname("/onboarding"));
    expect(screen).toHaveSearchParams({ step: "transcript", return: "/student/courses?term=202510&tab=schedule" });
  });

  test("Open academic profile goes to the account sheet's academic view", async () => {
    // Arrange
    server();
    await renderApp({ session: STUDENT, url: "/student/courses?term=202510&tab=schedule" });
    /* the account sheet's route is another task's; this checks only where the link goes */
    const push = jest.spyOn(router, "push").mockImplementation(() => {});

    // Act
    await fireEvent.press(await screen.findByRole("button", { name: "Open academic profile" }));

    // Assert
    expect(push).toHaveBeenCalledWith("/account?view=academic");
    push.mockRestore();
  });

  test("a past term chosen on Catalogue opens in My schedule, with a way back to the planning catalogue", async () => {
    // Arrange
    server();
    await renderApp({ session: STUDENT, url: "/student/courses" });
    await fireEvent.press(await screen.findByRole("button", { name: "Semester: Fall 2026, NOW" }));
    await fireEvent.press(within(await screen.findByTestId("semester-sheet")).getByRole("button", { name: /^Spring 2025, TAKEN/ }));

    // Act
    const note = await screen.findByTestId("opened-note");

    // Assert
    expect(note).toHaveTextContent(
      "Spring 2025 opened in My schedule. The catalogue lists terms you can still take. Back to the Spring 2027 catalogue",
      { exact: false },
    );
    expect(screen).toHaveSearchParams({ term: "202510", tab: "schedule" });
    expect(selected(segment("My schedule"))).toBe(true);
    expect(await screen.findByText("Taken · Spring 2025")).toBeOnTheScreen();
    await fireEvent.press(within(note).getByRole("link", { name: "Back to the Spring 2027 catalogue" }));
    await waitFor(() => expect(screen).toHaveSearchParams({ term: "202710", tab: "catalogue" }));
    expect(screen.queryByTestId("opened-note")).toBeNull();
  });

  test("an address naming a past term on Catalogue shows My schedule with the same note", async () => {
    // Arrange
    server();

    // Act
    await renderApp({ session: STUDENT, url: "/student/courses?term=202510&tab=catalogue" });

    // Assert
    expect(await screen.findByTestId("opened-note")).toBeOnTheScreen();
    expect(selected(segment("My schedule"))).toBe(true);
    expect(screen.queryByTestId("schedule-row")).toBeNull();
  });

  test("picking a past term from My schedule shows no note", async () => {
    // Arrange
    server();
    await renderApp({ session: STUDENT, url: "/student/courses?tab=schedule" });
    await fireEvent.press(await screen.findByRole("button", { name: "Semester: Fall 2026, NOW" }));

    // Act
    await fireEvent.press(within(await screen.findByTestId("semester-sheet")).getByRole("button", { name: /^Spring 2025, TAKEN/ }));

    // Assert
    expect(await screen.findByText("Taken · Spring 2025")).toBeOnTheScreen();
    expect(screen.queryByTestId("opened-note")).toBeNull();
  });

  test("Courses offers no degree-audit import anywhere", async () => {
    // Arrange
    server({ "GET /me/completed-courses": json([]) });

    // Act
    await renderApp({ session: STUDENT, url: "/student/courses?term=202710&tab=schedule" });
    await screen.findByText("My schedule · Spring 2027");

    // Assert
    expect(screen.queryByText("Add your past courses")).toBeNull();
    expect(screen.queryByText("Update from your degree audit")).toBeNull();
    expect(screen.queryByText(/degree audit/i)).toBeNull();
  });

  test("the old /student/schedule address opens Courses on My schedule", async () => {
    // Arrange
    server();

    // Act
    await renderApp({ session: STUDENT, url: "/student/schedule" });

    // Assert
    await waitFor(() => expect(screen).toHavePathname("/student/courses"));
    expect(screen).toHaveSearchParams({ tab: "schedule" });
    expect(await screen.findByText("Enrolled · Fall 2026")).toBeOnTheScreen();
  });
});
