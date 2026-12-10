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

const FALL = "GET /catalog?q=&limit=50&term=202630";
const SPRING = "GET /catalog?q=&limit=50&term=202710";
const PLANNING_URL = "/student/courses?term=202710&tab=catalogue";

/** Opens a course's row so its sections show. */
const open = async (name) => fireEvent.press(await screen.findByRole("button", { name }));

describe("the course catalogue", () => {
  afterEach(async () => {
    await backToRealTimers();
  });

  test("lists the courses that GET /catalog returns for the term, and an open one shows its sections", async () => {
    // Arrange
    mockApi({ [FALL]: json(CATALOG) });
    await renderApp({ session: STUDENT, url: "/student/courses" });

    // Act
    await open("FINE 4170 · Financial Modeling");

    // Assert
    expect(screen.getByText("Fall 2026 · from tulanecourses.com")).toBeOnTheScreen();
    expect(screen.getByText("3 credits")).toBeOnTheScreen();
    expect(screen.getByText("C. Edward Fee · MW 3:30-4:45 pm · Goldring 101")).toBeOnTheScreen();
    expect(screen.getByText("CMPS 1500 · Intro to Computer Science")).toBeOnTheScreen();
    expect(screen.getByText("4.4 RMP · 5 ratings · difficulty 2.4")).toBeOnTheScreen();
    expect(screen.getByText("No RMP rating")).toBeOnTheScreen();
  });

  test("typing a search and pressing search asks the term's catalogue for it", async () => {
    // Arrange
    const fetchMock = mockApi({
      [FALL]: json(CATALOG),
      "GET /catalog?q=modeling&limit=50&term=202630": json([CATALOG[0]]),
    });
    await renderApp({ session: STUDENT, url: "/student/courses" });
    await screen.findByText("CMPS 1500 · Intro to Computer Science");

    // Act
    const box = screen.getByPlaceholderText("Search Fall 2026 sections");
    await fireEvent.changeText(box, "modeling");
    await fireEvent(box, "submitEditing");

    // Assert
    await waitFor(() => expect(screen.queryByText("CMPS 1500 · Intro to Computer Science")).toBeNull(), { timeout: 3000 });
    expect(screen.getByText("FINE 4170 · Financial Modeling")).toBeOnTheScreen();
    expect(fetchMock).toHaveBeenCalledWith("http://api.test/catalog?q=modeling&limit=50&term=202630", expect.anything());
  });

  test("a search nothing matches says so", async () => {
    // Arrange
    mockApi({ [FALL]: json(CATALOG), "GET /catalog?q=astronomy&limit=50&term=202630": json([]) });
    await renderApp({ session: STUDENT, url: "/student/courses" });
    await screen.findByText("CMPS 1500 · Intro to Computer Science");

    // Act
    const box = screen.getByPlaceholderText("Search Fall 2026 sections");
    await fireEvent.changeText(box, "astronomy");
    await fireEvent(box, "submitEditing");

    // Assert
    expect(await screen.findByText("No courses match that search.", {}, { timeout: 3000 })).toBeOnTheScreen();
  });

  test("hearting a section on the planning term sends it to the server and puts it on My schedule with its time", async () => {
    // Arrange
    const saved = [];
    const fetchMock = mockApi({
      [SPRING]: json(CATALOG),
      "GET /me/schedule": () => json(saved),
      "POST /me/schedule": (init) => {
        saved.push(JSON.parse(init.body));
        return json(JSON.parse(init.body), 201);
      },
    });
    await renderApp({ session: STUDENT, url: PLANNING_URL });
    await open("FINE 4170 · Financial Modeling");
    const heart = screen.getByRole("togglebutton", { name: "Save FINE 4170 section 01 to your schedule" });

    // Act
    await fireEvent.press(heart);
    await act(async () => router.setParams({ tab: "schedule" }));

    // Assert
    expect(await screen.findByLabelText("FINE 4170, Monday, 3:30 pm to 4:45 pm")).toBeOnTheScreen();
    expect(bodiesSent(fetchMock, "POST", "/me/schedule")).toEqual([
      expect.objectContaining({ code: "FINE 4170", section: "01", crn: "12345", meeting: "MW 3:30-4:45 pm", credits: 3 }),
    ]);
  });

  test("a heart the server refuses is undone, and the screen says it could not save", async () => {
    // Arrange
    mockApi({
      [SPRING]: json(CATALOG),
      "GET /me/schedule": json([]),
      "POST /me/schedule": json({ message: "No" }, 500),
    });
    await renderApp({ session: STUDENT, url: PLANNING_URL });
    await open("FINE 4170 · Financial Modeling");
    const heart = screen.getByRole("togglebutton", { name: "Save FINE 4170 section 01 to your schedule" });

    // Act
    await fireEvent.press(heart);

    // Assert
    expect(await screen.findByText(SAVE_ERROR)).toBeOnTheScreen();
    expect(screen.getByRole("togglebutton", { name: "Save FINE 4170 section 01 to your schedule" }).props.accessibilityState).toEqual({ checked: false });
  });

  test("a section the server already holds shows as hearted, and a second press removes it", async () => {
    // Arrange
    const fetchMock = mockApi({
      [SPRING]: json(CATALOG),
      "GET /me/schedule": json([{ code: "FINE 4170", title: "Financial Modeling", credits: 3, instructor: "C. Edward Fee", meeting: "MW 3:30-4:45 pm", section: "01", crn: "12345", rating: null }]),
      "DELETE /me/schedule/12345": json(null, 204),
    });
    await renderApp({ session: STUDENT, url: PLANNING_URL });
    await open("FINE 4170 · Financial Modeling");
    const heart = screen.getByRole("togglebutton", { name: "Save FINE 4170 section 01 to your schedule" });
    await waitFor(() => expect(screen.getByRole("togglebutton", { name: "Save FINE 4170 section 01 to your schedule" }).props.accessibilityState).toEqual({ checked: true }));

    // Act
    await fireEvent.press(heart);

    // Assert
    expect(screen.getByRole("togglebutton", { name: "Save FINE 4170 section 01 to your schedule" }).props.accessibilityState).toEqual({ checked: false });
    await waitFor(() => expect(fetchMock).toHaveBeenCalledWith("http://api.test/me/schedule/12345", expect.objectContaining({ method: "DELETE" })));
  });

  test("a catalogue that cannot be loaded says so and offers to try again", async () => {
    // Arrange
    mockApi({ [FALL]: json({ message: "The catalogue is down." }, 503) });

    // Act
    await renderApp({ session: STUDENT, url: "/student/courses" });

    // Assert
    expect(await screen.findByRole("button", { name: "Try again" })).toBeOnTheScreen();
    expect(screen.queryByRole("togglebutton")).toBeNull();
  });

  test("a course the student has completed carries a Completed tag, and one still in progress does not", async () => {
    // Arrange
    mockApi({
      [FALL]: json(CATALOG),
      "GET /me/completed-courses": json([
        { code: "FINE 4170", title: "Financial Modeling", term: "Fall 2024", grade: "A", credits: 3, status: "COMPLETED", inCatalogue: true },
        { code: "CMPS 1500", title: "Intro", term: "Spring 2025", grade: null, credits: 4, status: "IN_PROGRESS", inCatalogue: true },
      ]),
    });

    // Act
    await renderApp({ session: STUDENT, url: "/student/courses" });
    await screen.findByText("CMPS 1500 · Intro to Computer Science");

    // Assert
    expect(await screen.findAllByText("Completed")).toHaveLength(1);
    expect(within(screen.getByTestId("course-FINE 4170")).getByText("Completed")).toBeOnTheScreen();
  });

  test("a course the latest academic profile lists, however its code is written, is tagged Completed", async () => {
    // Arrange
    mockApi({
      [FALL]: json(CATALOG),
      "GET /submissions": json([
        { id: 6, createdAt: "2026-09-01T15:30:00Z", completedCourses: "FINE 4170" },
        { id: 7, createdAt: "2026-10-03T15:30:00Z", completedCourses: "cmps-1500, ECON 1010" },
      ]),
    });

    // Act
    await renderApp({ session: STUDENT, url: "/student/courses" });

    // Assert
    await waitFor(() => expect(within(screen.getByTestId("course-CMPS 1500")).getByText("Completed")).toBeOnTheScreen());
    expect(within(screen.getByTestId("course-FINE 4170")).queryByText("Completed")).toBeNull();
  });
});
