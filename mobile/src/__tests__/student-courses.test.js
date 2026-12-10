import { act, fireEvent, screen, waitFor, within } from "@testing-library/react-native";
import { router } from "expo-router";
import { STUDENT, backToRealTimers, bodiesSent, json, mockApi, renderApp } from "../testing/renderApp";

const CATALOG = [
  {
    code: "FINE 4170",
    title: "Financial Modeling",
    credits: 3,
    creditsText: "3",
    description: "Building valuation models in Excel.",
    term: "Fall 2026",
    sections: [
      { crn: "12345", section: "01", instructor: "C. Edward Fee", meeting: "MW 3:30-4:45 pm", location: "Goldring 101", rating: { score: 4.4, count: 5, difficulty: 2.4, wouldTakeAgain: 83, url: "https://www.ratemyprofessors.com/professor/1" } },
      { crn: "12346", section: "02", instructor: null, meeting: null, location: "Online", rating: null },
    ],
  },
  { code: "CMPS 1500", title: "Intro to Computer Science", credits: 4, creditsText: "4", description: "Programming.", term: "Fall 2026", sections: [] },
];
const SAVE_ERROR = "Could not save that. Check your connection and try again.";

describe("the course catalogue", () => {
  afterEach(async () => {
    await backToRealTimers();
  });

  test("lists the courses and sections that GET /catalog returns", async () => {
    // Arrange
    mockApi({ "GET /catalog?q=&limit=50": json(CATALOG) });

    // Act
    await renderApp({ session: STUDENT, url: "/student/courses" });

    // Assert
    expect(await screen.findByText("FINE 4170")).toBeOnTheScreen();
    expect(screen.getByText("Fall 2026 · from tulanecourses.com")).toBeOnTheScreen();
    expect(screen.getByText("Financial Modeling")).toBeOnTheScreen();
    expect(screen.getByText("3 credits")).toBeOnTheScreen();
    expect(screen.getByText("C. Edward Fee · MW 3:30-4:45 pm · Goldring 101")).toBeOnTheScreen();
    expect(screen.getByText("CMPS 1500")).toBeOnTheScreen();
    expect(screen.getByText("4.4 RMP · 5 ratings · difficulty 2.4")).toBeOnTheScreen();
    expect(screen.getByText("No RMP rating")).toBeOnTheScreen();
  });

  test("typing a search and pressing search asks the catalogue for it", async () => {
    // Arrange
    const fetchMock = mockApi({
      "GET /catalog?q=&limit=50": json(CATALOG),
      "GET /catalog?q=modeling&limit=50": json([CATALOG[0]]),
    });
    await renderApp({ session: STUDENT, url: "/student/courses" });
    await screen.findByText("CMPS 1500");

    // Act
    const box = screen.getByPlaceholderText("Search by code, title or topic");
    await fireEvent.changeText(box, "modeling");
    await fireEvent(box, "submitEditing");

    // Assert
    await waitFor(() => expect(screen.queryByText("CMPS 1500")).toBeNull(), { timeout: 3000 });
    expect(screen.getByText("FINE 4170")).toBeOnTheScreen();
    expect(fetchMock).toHaveBeenCalledWith("http://api.test/catalog?q=modeling&limit=50", expect.anything());
  });

  test("a search nothing matches says so", async () => {
    // Arrange
    mockApi({ "GET /catalog?q=&limit=50": json(CATALOG), "GET /catalog?q=astronomy&limit=50": json([]) });
    await renderApp({ session: STUDENT, url: "/student/courses" });
    await screen.findByText("CMPS 1500");

    // Act
    const box = screen.getByPlaceholderText("Search by code, title or topic");
    await fireEvent.changeText(box, "astronomy");
    await fireEvent(box, "submitEditing");

    // Assert
    expect(await screen.findByText("No courses match that search.", {}, { timeout: 3000 })).toBeOnTheScreen();
  });

  test("hearting a section sends it to the server and puts it on the planner with its time", async () => {
    // Arrange
    const saved = [];
    const fetchMock = mockApi({
      "GET /catalog?q=&limit=50": json(CATALOG),
      "GET /me/schedule": () => json(saved),
      "POST /me/schedule": (init) => {
        saved.push(JSON.parse(init.body));
        return json(JSON.parse(init.body), 201);
      },
    });
    await renderApp({ session: STUDENT, url: "/student/courses" });
    const heart = await screen.findByRole("togglebutton", { name: "Save FINE 4170 section 01 to your schedule" });

    // Act
    await fireEvent.press(heart);
    await act(async () => router.push("/student/schedule"));

    // Assert
    expect(await screen.findByLabelText("FINE 4170, Monday, 3:30 pm to 4:45 pm")).toBeOnTheScreen();
    expect(bodiesSent(fetchMock, "POST", "/me/schedule")).toEqual([
      expect.objectContaining({ code: "FINE 4170", section: "01", crn: "12345", meeting: "MW 3:30-4:45 pm", credits: 3 }),
    ]);
  });

  test("a heart the server refuses is undone, and the screen says it could not save", async () => {
    // Arrange
    mockApi({
      "GET /catalog?q=&limit=50": json(CATALOG),
      "GET /me/schedule": json([]),
      "POST /me/schedule": json({ message: "No" }, 500),
    });
    await renderApp({ session: STUDENT, url: "/student/courses" });
    const heart = await screen.findByRole("togglebutton", { name: "Save FINE 4170 section 01 to your schedule" });

    // Act
    await fireEvent.press(heart);

    // Assert
    expect(await screen.findByText(SAVE_ERROR)).toBeOnTheScreen();
    expect(screen.getByRole("togglebutton", { name: "Save FINE 4170 section 01 to your schedule" }).props.accessibilityState).toEqual({ checked: false });
  });

  test("a section the server already holds shows as hearted, and a second press removes it", async () => {
    // Arrange
    const fetchMock = mockApi({
      "GET /catalog?q=&limit=50": json(CATALOG),
      "GET /me/schedule": json([{ code: "FINE 4170", title: "Financial Modeling", credits: 3, instructor: "C. Edward Fee", meeting: "MW 3:30-4:45 pm", section: "01", crn: "12345", rating: null }]),
      "DELETE /me/schedule/12345": json(null, 204),
    });
    await renderApp({ session: STUDENT, url: "/student/courses" });
    const heart = await screen.findByRole("togglebutton", { name: "Save FINE 4170 section 01 to your schedule" });
    await waitFor(() => expect(screen.getByRole("togglebutton", { name: "Save FINE 4170 section 01 to your schedule" }).props.accessibilityState).toEqual({ checked: true }));

    // Act
    await fireEvent.press(heart);

    // Assert
    expect(screen.getByRole("togglebutton", { name: "Save FINE 4170 section 01 to your schedule" }).props.accessibilityState).toEqual({ checked: false });
    await waitFor(() => expect(fetchMock).toHaveBeenCalledWith("http://api.test/me/schedule/12345", expect.objectContaining({ method: "DELETE" })));
  });

  test("a server without /catalog falls back to the plain course list and says so", async () => {
    // Arrange
    mockApi({
      "GET /catalog?q=&limit=50": json({ message: "Not found" }, 404),
      "GET /courses": json([{ id: 1, code: "FINE 3010", title: "Corporate Finance", description: "Valuation." }]),
    });

    // Act
    await renderApp({ session: STUDENT, url: "/student/courses" });

    // Assert
    expect(await screen.findByText("FINE 3010")).toBeOnTheScreen();
    expect(screen.getByText("Valuation.")).toBeOnTheScreen();
    expect(screen.getByText("The full Fall 2026 catalogue arrives with the next server update.")).toBeOnTheScreen();
    expect(screen.queryByRole("togglebutton")).toBeNull();
  });

  test("a course the student has completed carries a Completed tag, and one still in progress does not", async () => {
    // Arrange
    mockApi({
      "GET /catalog?q=&limit=50": json(CATALOG),
      "GET /me/completed-courses": json([
        { code: "FINE 4170", title: "Financial Modeling", term: "Fall 2024", grade: "A", credits: 3, status: "COMPLETED", inCatalogue: true },
        { code: "CMPS 1500", title: "Intro", term: "Spring 2025", grade: null, credits: 4, status: "IN_PROGRESS", inCatalogue: true },
      ]),
    });

    // Act
    await renderApp({ session: STUDENT, url: "/student/courses" });
    await screen.findByText("CMPS 1500");

    // Assert
    expect(await screen.findAllByText("Completed")).toHaveLength(1);
    expect(within(screen.getByText("FINE 4170").parent).getByText("Completed")).toBeOnTheScreen();
  });
});

describe("your record, beside the catalogue", () => {
  const TABLE = [
    { id: 1, code: "FINE 4170", title: "Financial Modeling", description: "Valuation." },
    { id: 2, code: "CMPS 1500", title: "Intro to Computer Science", description: "Programming." },
  ];
  const profile = (completedCourses, extra = {}) => ({ id: 7, createdAt: "2026-10-03T15:30:00Z", completedCourses, ...extra });

  afterEach(async () => {
    await backToRealTimers();
  });

  test("with no profile submitted, says so and offers to submit one", async () => {
    // Arrange
    mockApi({ "GET /catalog?q=&limit=50": json(CATALOG), "GET /courses": json(TABLE), "GET /submissions": json([]) });

    // Act
    await renderApp({ session: STUDENT, url: "/student/courses" });

    // Assert
    expect(await screen.findByText("No profile submitted yet. Submit one to mark the courses you have completed.")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Submit a profile" })).toBeOnTheScreen();
    expect(screen.queryByText("Not in the catalogue")).toBeNull();
  });

  test("Submit a profile opens Academic profile in the account sheet", async () => {
    // Arrange
    mockApi({ "GET /catalog?q=&limit=50": json(CATALOG), "GET /courses": json(TABLE), "GET /submissions": json([]) });
    await renderApp({ session: STUDENT, url: "/student/courses" });

    // Act
    await fireEvent.press(await screen.findByRole("button", { name: "Submit a profile" }));

    // Assert
    /* the old Profiles tab is now Academic profile in the account sheet */
    expect(await screen.findByRole("header", { name: "ACADEMIC PROFILE." })).toBeOnTheScreen();
    await waitFor(() => expect(screen).toHavePathname("/account"));
  });

  test("lists the completed courses of the latest profile that the catalogue does not have", async () => {
    // Arrange
    mockApi({
      "GET /catalog?q=&limit=50": json(CATALOG),
      "GET /courses": json(TABLE),
      "GET /submissions": json([
        profile("FINE 4170, PSYC 1000", { id: 6, createdAt: "2026-09-01T15:30:00Z" }),
        profile("fine-4170, ECON 1010, HIST 2000"),
      ]),
    });

    // Act
    await renderApp({ session: STUDENT, url: "/student/courses" });

    // Assert
    expect(await screen.findByText("Not in the catalogue")).toBeOnTheScreen();
    expect(screen.getAllByTestId("outside-course").map((c) => c.props.children)).toEqual(["ECON 1010", "HIST 2000"]);
    expect(screen.getByText("3 completed")).toBeOnTheScreen();
  });

  test("when every completed course is in the catalogue, says so, tags it and counts it in the meta", async () => {
    // Arrange
    mockApi({
      "GET /catalog?q=&limit=50": json(CATALOG),
      "GET /courses": json(TABLE),
      "GET /submissions": json([profile("CMPS1500")]),
    });

    // Act
    await renderApp({ session: STUDENT, url: "/student/courses" });

    // Assert
    expect(await screen.findByText("Every completed course is in the catalogue.")).toBeOnTheScreen();
    expect(screen.getByTestId("catalogue-meta")).toHaveTextContent("2 courses · 1 completed");
    expect(within(screen.getByText("CMPS 1500").parent).getByText("Completed")).toBeOnTheScreen();
  });

  test("a record that cannot be loaded leaves the catalogue in place and says to pull down", async () => {
    // Arrange
    mockApi({ "GET /catalog?q=&limit=50": json(CATALOG), "GET /courses": json(TABLE), "GET /submissions": json({ message: "Down" }, 503) });

    // Act
    await renderApp({ session: STUDENT, url: "/student/courses" });

    // Assert
    expect(await screen.findByText("Could not load your record. Pull down to try again.")).toBeOnTheScreen();
    expect(screen.getByText("FINE 4170")).toBeOnTheScreen();
  });
});
