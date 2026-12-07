import { fireEvent, screen } from "@testing-library/react-native";
import { ADVISOR, backToRealTimers, json, mockApi, renderApp } from "../testing/renderApp";
import { localToIso } from "../components/advisor/format";

const STUDENTS = [
  { id: 3, name: "Morgan Thibodaux", email: "morgan@tulane.edu", submissionCount: 1 },
  { id: 4, name: "Riley Boudreaux", email: "riley@tulane.edu", submissionCount: 0 },
];
const BOOKED = { id: 5, studentId: 3, studentName: "Morgan Thibodaux", initials: "MT", startsAt: "2026-11-17T18:30:00Z", tags: ["First session"] };

describe("advisor appointments", () => {
  afterEach(async () => {
    await backToRealTimers();
  });

  test("lists the booked sessions with their tags", async () => {
    // Arrange
    mockApi({ "GET /advisor/appointments": json([BOOKED]), "GET /advisor/students": json(STUDENTS) });

    // Act
    await renderApp({ session: ADVISOR, url: "/advisor/appointments" });

    // Assert
    expect(await screen.findByText("1 sessions")).toBeOnTheScreen();
    expect(screen.getByText("First session")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Book appointment" })).toBeOnTheScreen();
  });

  test("a form with no student or a bad date is refused without calling the API", async () => {
    // Arrange
    const spy = mockApi({ "GET /advisor/appointments": json([]), "GET /advisor/students": json(STUDENTS) });
    await renderApp({ session: ADVISOR, url: "/advisor/appointments" });
    await fireEvent.press(await screen.findByRole("button", { name: "Student Morgan Thibodaux" }));
    await fireEvent.changeText(screen.getByPlaceholderText("2026-11-17"), "2026-13-45");
    await fireEvent.changeText(screen.getByPlaceholderText("14:30"), "14:30");

    // Act
    await fireEvent.press(screen.getByRole("button", { name: "Book appointment" }));

    // Assert
    expect(screen.getByText(/^Choose a student, a date as YYYY-MM-DD/)).toBeOnTheScreen();
    expect(spy.mock.calls.some(([, init]) => init.method === "POST")).toBe(false);
  });

  test("booking posts the chosen student, an ISO time and the tags, then shows the new session", async () => {
    // Arrange
    let booked = [];
    const spy = mockApi({
      "GET /advisor/appointments": () => json(booked),
      "GET /advisor/students": json(STUDENTS),
      "POST /advisor/appointments": () => {
        booked = [BOOKED];
        return json(BOOKED, 201);
      },
    });
    await renderApp({ session: ADVISOR, url: "/advisor/appointments" });
    await fireEvent.press(await screen.findByRole("button", { name: "Student Morgan Thibodaux" }));
    await fireEvent.changeText(screen.getByPlaceholderText("2026-11-17"), "2026-11-17");
    await fireEvent.changeText(screen.getByPlaceholderText("14:30"), "14:30");
    await fireEvent.changeText(screen.getByPlaceholderText("First session, Resume review"), "First session");

    // Act
    await fireEvent.press(screen.getByRole("button", { name: "Book appointment" }));

    // Assert
    expect(await screen.findByText("1 sessions")).toBeOnTheScreen();
    const post = spy.mock.calls.find(([, init]) => init.method === "POST");
    expect(JSON.parse(post[1].body)).toEqual({ studentId: 3, startsAt: localToIso("2026-11-17", "14:30"), tags: "First session" });
  });

  test("cancelling asks to confirm, then removes the session", async () => {
    // Arrange
    let booked = [BOOKED];
    const spy = mockApi({
      "GET /advisor/appointments": () => json(booked),
      "GET /advisor/students": json(STUDENTS),
      "DELETE /advisor/appointments/5": () => {
        booked = [];
        return json(null, 204);
      },
    });
    await renderApp({ session: ADVISOR, url: "/advisor/appointments" });
    await fireEvent.press(await screen.findByRole("button", { name: "Cancel" }));

    // Act
    await fireEvent.press(screen.getByRole("button", { name: "Confirm cancel" }));

    // Assert
    expect(await screen.findByText("No appointments booked.")).toBeOnTheScreen();
    expect(spy.mock.calls.some(([url, init]) => init.method === "DELETE" && url.endsWith("/advisor/appointments/5"))).toBe(true);
  });

  test("Keep backs out of a cancel", async () => {
    // Arrange
    mockApi({ "GET /advisor/appointments": json([BOOKED]), "GET /advisor/students": json(STUDENTS) });
    await renderApp({ session: ADVISOR, url: "/advisor/appointments" });
    await fireEvent.press(await screen.findByRole("button", { name: "Cancel" }));

    // Act
    await fireEvent.press(screen.getByRole("button", { name: "Keep" }));

    // Assert
    expect(screen.getByRole("button", { name: "Cancel" })).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Confirm cancel" })).toBeNull();
  });

  test("localToIso accepts real dates and refuses impossible ones", () => {
    // Arrange and Act
    const good = localToIso("2026-02-28", "09:05");
    const badDay = localToIso("2026-02-30", "09:05");
    const badTime = localToIso("2026-02-28", "25:00");

    // Assert
    expect(good).toBe(new Date(2026, 1, 28, 9, 5).toISOString());
    expect(badDay).toBeNull();
    expect(badTime).toBeNull();
  });
});
