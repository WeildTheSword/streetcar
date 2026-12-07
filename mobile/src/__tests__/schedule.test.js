import { fireEvent, screen, waitFor, within } from "@testing-library/react-native";
import * as SecureStore from "expo-secure-store";
import { STUDENT, backToRealTimers, bodiesSent, json, mockApi, renderApp } from "../testing/renderApp";

const KEY = "streetcar.schedule.morgan";
const SAVE_ERROR = "Could not save that. Check your connection and try again.";
const entry = (code, meeting, extra = {}) => ({
  code,
  title: `${code} title`,
  credits: null,
  instructor: "Dr. Roux",
  meeting,
  section: null,
  crn: null,
  rating: null,
  ...extra,
});

describe("the schedule planner", () => {
  afterEach(async () => {
    await backToRealTimers();
    await SecureStore.deleteItemAsync(KEY);
  });

  test("with nothing saved, says how to add a course", async () => {
    // Arrange
    mockApi({ "GET /me/schedule": json([]) });

    // Act
    await renderApp({ session: STUDENT, url: "/student/schedule" });

    // Assert
    expect(await screen.findByText("Nothing saved yet. Heart a recommended course on the portal to plan it here.")).toBeOnTheScreen();
    expect(screen.getByText("Fall 2026")).toBeOnTheScreen();
  });

  test("a saved course is a block on the grid, labelled by day and time, with the credits total", async () => {
    // Arrange
    mockApi({ "GET /me/schedule": json([entry("FINE 4170", "MW 3:30-4:45 pm", { credits: 3 })]) });

    // Act
    await renderApp({ session: STUDENT, url: "/student/schedule" });
    await screen.findByTestId("week-grid");

    // Assert
    expect(screen.getByLabelText("FINE 4170, Monday, 3:30 pm to 4:45 pm")).toBeOnTheScreen();
    expect(screen.getByLabelText("FINE 4170, Wednesday, 3:30 pm to 4:45 pm")).toBeOnTheScreen();
    expect(screen.getByText("Fall 2026 · 3 credits")).toBeOnTheScreen();
    expect(screen.queryByText("Time conflict")).toBeNull();
  });

  test("two overlapping saved courses show the conflict notice", async () => {
    // Arrange
    mockApi({ "GET /me/schedule": json([entry("FINE 4170", "MW 3:30-4:45 pm"), entry("ECON 3000", "MW 4:00-5:15 pm")]) });

    // Act
    await renderApp({ session: STUDENT, url: "/student/schedule" });
    await screen.findByTestId("week-grid");

    // Assert
    expect(screen.getByText("Time conflict")).toBeOnTheScreen();
    expect(screen.getByText("FINE 4170 overlaps ECON 3000")).toBeOnTheScreen();
  });

  test("a course with no readable time is listed as to be announced and left off the grid", async () => {
    // Arrange
    mockApi({ "GET /me/schedule": json([entry("FINE 4999", "Arranged")]) });

    // Act
    await renderApp({ session: STUDENT, url: "/student/schedule" });
    await screen.findByTestId("week-grid");

    // Assert
    expect(screen.getByText("Dr. Roux · Time to be announced")).toBeOnTheScreen();
    expect(screen.queryByLabelText(/^FINE 4999, /)).toBeNull();
  });

  test("the heart takes a course off the schedule and tells the server", async () => {
    // Arrange
    const fetchMock = mockApi({
      "GET /me/schedule": json([entry("FINE 4170", "MW 3:30-4:45 pm")]),
      "DELETE /me/schedule/FINE%204170": json(null, 204),
    });
    await renderApp({ session: STUDENT, url: "/student/schedule" });
    const heart = await screen.findByRole("togglebutton", { name: "Remove FINE 4170 from your schedule" });

    // Act
    await fireEvent.press(heart);

    // Assert
    expect(screen.getByText(/^Nothing saved yet/)).toBeOnTheScreen();
    await waitFor(() => expect(fetchMock).toHaveBeenCalledWith("http://api.test/me/schedule/FINE%204170", expect.objectContaining({ method: "DELETE" })));
    expect(screen.queryByText(SAVE_ERROR)).toBeNull();
  });

  test("when the server refuses the removal, the course comes back where it was and the screen says so", async () => {
    // Arrange
    mockApi({
      "GET /me/schedule": json([entry("FINE 4170", "MW 3:30-4:45 pm"), entry("ECON 3000", "TR 9:00-10:15 am")]),
      "DELETE /me/schedule/FINE%204170": json({ message: "No" }, 500),
    });
    await renderApp({ session: STUDENT, url: "/student/schedule" });
    const heart = await screen.findByRole("togglebutton", { name: "Remove FINE 4170 from your schedule" });

    // Act
    await fireEvent.press(heart);

    // Assert
    expect(await screen.findByText(SAVE_ERROR)).toBeOnTheScreen();
    const rows = screen.getAllByTestId("schedule-item");
    expect(rows).toHaveLength(2);
    expect(within(rows[0]).getByText("FINE 4170 · FINE 4170 title")).toBeOnTheScreen();
  });

  test("an older list kept on this phone is uploaded once and then deleted from the phone", async () => {
    // Arrange
    const forgotten = jest.spyOn(SecureStore, "deleteItemAsync");
    await SecureStore.setItemAsync(KEY, JSON.stringify([entry("FINE 4170", "MW 3:30-4:45 pm", { credits: 3, crn: "12345", section: "01" }), "FINE 1000", null]));
    const fetchMock = mockApi({
      "GET /me/schedule": json([]),
      "POST /me/schedule": (init) => json(JSON.parse(init.body), 201),
    });

    // Act
    await renderApp({ session: STUDENT, url: "/student/schedule" });

    // Assert
    expect(await screen.findByLabelText("FINE 4170, Monday, 3:30 pm to 4:45 pm")).toBeOnTheScreen();
    expect(bodiesSent(fetchMock, "POST", "/me/schedule")).toEqual([
      { code: "FINE 4170", title: "FINE 4170 title", credits: 3, instructor: "Dr. Roux", meeting: "MW 3:30-4:45 pm", section: "01", crn: "12345", rating: null },
    ]);
    await waitFor(() => expect(forgotten).toHaveBeenCalledWith(KEY));
    expect(await SecureStore.getItemAsync(KEY)).toBeNull();
  });

  test("an older list is not uploaded twice: what the server has is skipped, and the phone's copy still goes", async () => {
    // Arrange
    const forgotten = jest.spyOn(SecureStore, "deleteItemAsync");
    await SecureStore.setItemAsync(KEY, JSON.stringify([entry("FINE 4170", "MW 3:30-4:45 pm")]));
    const fetchMock = mockApi({ "GET /me/schedule": json([entry("FINE 4170", "MW 3:30-4:45 pm")]) });

    // Act
    await renderApp({ session: STUDENT, url: "/student/schedule" });
    await screen.findByTestId("week-grid");

    // Assert
    await waitFor(() => expect(forgotten).toHaveBeenCalledWith(KEY));
    expect(await SecureStore.getItemAsync(KEY)).toBeNull();
    expect(bodiesSent(fetchMock, "POST", "/me/schedule")).toEqual([]);
  });

  test("an older list stays on the phone when the server cannot be reached, to try again next time", async () => {
    // Arrange
    await SecureStore.setItemAsync(KEY, JSON.stringify([entry("FINE 4170", "MW 3:30-4:45 pm")]));
    const fetchMock = mockApi({ "GET /me/schedule": json([]), "POST /me/schedule": json({ message: "Down" }, 503) });

    // Act
    await renderApp({ session: STUDENT, url: "/student/schedule" });
    await waitFor(() => expect(bodiesSent(fetchMock, "POST", "/me/schedule")).toHaveLength(1));

    // Assert
    expect(await SecureStore.getItemAsync(KEY)).not.toBeNull();
  });

  test("a list the server holds is not hidden when the phone has nothing stored", async () => {
    // Arrange
    mockApi({ "GET /me/schedule": json([entry("FINE 4170", "MW 3:30-4:45 pm")]) });

    // Act
    await renderApp({ session: STUDENT, url: "/student/schedule" });

    await screen.findByTestId("week-grid");

    // Assert
    expect(screen.getByLabelText("FINE 4170, Monday, 3:30 pm to 4:45 pm")).toBeOnTheScreen();
    expect(await SecureStore.getItemAsync(KEY)).toBeNull();
  });

  test("past courses leave out what is in progress this term and keep every other course", async () => {
    // Arrange
    mockApi({
      "GET /me/schedule": json([entry("FINE 4170", "MW 3:30-4:45 pm")]),
      "GET /me/completed-courses": json([
        { code: "CMPS 3300", title: "Software Studio", term: "2026 Fall", credits: 3, grade: null, status: "IN_PROGRESS", inCatalogue: true },
        { code: "ACCN 2010", title: "Financial Accounting", term: "2026 Fall", credits: 3, grade: "A", status: "COMPLETED", inCatalogue: true },
        { code: "ECON 1010", title: "Economics", term: "Spring 2026", credits: 3, grade: null, status: "IN_PROGRESS", inCatalogue: true },
      ]),
    });

    // Act
    await renderApp({ session: STUDENT, url: "/student/schedule" });

    // Assert
    expect(await screen.findByText("ACCN 2010 · Financial Accounting")).toBeOnTheScreen();
    expect(screen.getByText("ECON 1010 · Economics")).toBeOnTheScreen();
    expect(screen.queryByText("CMPS 3300 · Software Studio")).toBeNull();
    expect(screen.getByText("Past courses · 3 credits earned")).toBeOnTheScreen();
  });

  describe("choosing a section", () => {
    const EBIO = entry("EBIO 1010", null, { title: "Principles of Biology", credits: 4, instructor: null });
    const CATALOG = [
      { code: "EBIO 1015", title: "Other", credits: 1, sections: [] },
      {
        code: "EBIO 1010",
        title: "Principles of Biology",
        credits: 4,
        sections: [
          { crn: "35865", section: "01", instructor: "Donata Henry", meeting: "MWF 10:00-10:50 am", rating: null },
          { crn: "35866", section: "02", instructor: "Sam Carter", meeting: "TR 1:00-2:15 pm", rating: null },
        ],
      },
    ];

    test("a course with several sections and no meeting offers them, and the choice replaces it", async () => {
      // Arrange
      const fetchMock = mockApi({
        "GET /me/schedule": json([EBIO]),
        "GET /catalog?q=EBIO%201010&limit=10": json(CATALOG),
        "POST /me/schedule": (init) => json(JSON.parse(init.body), 201),
        "DELETE /me/schedule/EBIO%201010": json(null, 204),
      });
      await renderApp({ session: STUDENT, url: "/student/schedule" });
      await fireEvent.press(await screen.findByRole("button", { name: "Choose your section" }));

      // Act
      await fireEvent.press(await screen.findByRole("button", { name: /TR 1:00-2:15 pm · Sam Carter/ }));

      // Assert
      await waitFor(() =>
        expect(fetchMock).toHaveBeenCalledWith("http://api.test/me/schedule/EBIO%201010", expect.objectContaining({ method: "DELETE" })),
      );
      expect(bodiesSent(fetchMock, "POST", "/me/schedule")).toEqual([
        { code: "EBIO 1010", title: "Principles of Biology", credits: 4, instructor: "Sam Carter", meeting: "TR 1:00-2:15 pm", section: "02", crn: "35866", rating: null },
      ]);
      expect(await screen.findByText("Sam Carter · TR 1:00-2:15 pm")).toBeOnTheScreen();
      expect(screen.queryByRole("button", { name: "Choose your section" })).toBeNull();
      expect(screen.getAllByTestId("schedule-item")).toHaveLength(1);
    });

    test("a course with one catalogue section shows no choice", async () => {
      // Arrange
      mockApi({
        "GET /me/schedule": json([EBIO]),
        "GET /catalog?q=EBIO%201010&limit=10": json([{ ...CATALOG[1], sections: [CATALOG[1].sections[0]] }]),
      });

      // Act
      await renderApp({ session: STUDENT, url: "/student/schedule" });

      // Assert
      await screen.findByTestId("schedule-item");
      expect(screen.queryByRole("button", { name: "Choose your section" })).toBeNull();
    });
  });
});
