import { act, fireEvent, screen, within } from "@testing-library/react-native";
import * as Notifications from "expo-notifications";
import { ADVISOR, backToRealTimers, json, mockApi, renderApp } from "../testing/renderApp";
import { NOW_TICK_MS } from "../lib/useNow";

const DASH = {
  advisor: { studentCount: 3, appointmentCount: 4 },
  nextAppointment: { time: "2:00 PM" },
  nextStudent: {
    name: "Morgan Thibodaux", year: "Junior", major: "Finance", gpa: 3.6, targetRole: "Analyst", matchPercent: 82, matchBasis: "Strong fit",
    concerns: [], firms: [{ name: "Goldman Sachs" }],
    conversations: [{ name: "Jules Landry", initials: "JL", role: "VP", statusLabel: "Replied" }],
    strategies: [{ number: "01", text: "Rehearse the technicals" }],
  },
  schedule: [],
  updates: [],
  alumniRadar: [],
};

describe("the advisor console", () => {
  afterEach(async () => {
    await backToRealTimers();
  });

  test("shows the next student's conversations, top firm and strategies", async () => {
    // Arrange
    mockApi({ "GET /advisors/bill/dashboard": json(DASH) });

    // Act
    await renderApp({ session: ADVISOR, url: "/advisor" });

    // Assert
    expect(await screen.findByText("Morgan is talking to")).toBeOnTheScreen();
    expect(screen.getByText("Jules Landry")).toBeOnTheScreen();
    expect(screen.getByText("Goldman Sachs")).toBeOnTheScreen();
    expect(screen.getByText("Morgan's fit")).toBeOnTheScreen();
    expect(screen.getByText("82%")).toBeOnTheScreen();
    expect(screen.getByText("Rehearse the technicals")).toBeOnTheScreen();
  });

  test("a card links to each insight and record page", async () => {
    // Arrange
    mockApi({ "GET /advisors/bill/dashboard": json(DASH), "GET /advisor/logs": json([]) });
    await renderApp({ session: ADVISOR, url: "/advisor" });
    const link = await screen.findByRole("link", { name: "Logs" });

    // Act
    await fireEvent.press(link);

    // Assert
    expect(await screen.findByText("No activity yet.")).toBeOnTheScreen();
    expect(screen).toHavePathname("/advisor-records/logs");
  });

  test("the pre-brief lists the adjacent paths with their fit", async () => {
    // Arrange
    mockApi({ "GET /advisors/bill/dashboard": json(FULL) });

    // Act
    await renderApp({ session: ADVISOR, url: "/advisor" });

    // Assert
    expect(await screen.findByText("Adjacent paths")).toBeOnTheScreen();
    expect(screen.getByText("Private Equity")).toBeOnTheScreen();
    expect(screen.getByText("74%")).toBeOnTheScreen();
    expect(screen.getByText("Corporate Development")).toBeOnTheScreen();
    expect(screen.getByText("61%")).toBeOnTheScreen();
  });

  test("See Student View opens the next student's record", async () => {
    // Arrange
    mockApi({ "GET /advisors/bill/dashboard": json(FULL), "GET /advisor/students/3": json(record(3, "Morgan Thibodaux")) });
    await renderApp({ session: ADVISOR, url: "/advisor" });

    // Act
    await fireEvent.press(await screen.findByRole("button", { name: "See Student View" }));

    // Assert
    expect(await screen.findByText("student3@tulane.edu")).toBeOnTheScreen();
    expect(screen).toHavePathname("/advisor-records/student");
  });

  test("today's schedule shows the next student in full, marked, and the others on one line", async () => {
    // Arrange
    jest.useFakeTimers({ now: MORNING });
    mockApi({ "GET /advisors/bill/dashboard": json(FULL) });

    // Act
    await renderApp({ session: ADVISOR, url: "/advisor" });

    // Assert
    const next = await screen.findByTestId("schedule-next");
    expect(within(next).getByText("Morgan Thibodaux")).toBeOnTheScreen();
    expect(within(next).getByText("Next up")).toBeOnTheScreen();
    expect(within(next).getByText("Finance · Junior · GPA 3.6")).toBeOnTheScreen();
    expect(within(next).getByText("Track: Investment Banking")).toBeOnTheScreen();
    expect(within(next).getByText("First session")).toBeOnTheScreen();
    expect(within(next).getByText("in 5 hr")).toBeOnTheScreen();
    expect(screen.getAllByText("Next up")).toHaveLength(1);
    const [row] = screen.getAllByTestId("schedule-row");
    expect(within(row).getByText("Riley Boudreaux")).toBeOnTheScreen();
    expect(within(row).getByText("3:30 PM")).toBeOnTheScreen();
    expect(within(row).getByText("in 6 hr 30 min")).toBeOnTheScreen();
    expect(screen.queryByText("Track: Consulting")).toBeNull();
    expect(screen.queryByText("Resume review")).toBeNull();
  });

  test("past the cap, the schedule shows three rows and how many more the full schedule holds", async () => {
    // Arrange
    jest.useFakeTimers({ now: MORNING });
    const busy = ["9:30 AM", "10:00 AM", "10:30 AM", "11:00 AM", "11:30 AM", "1:00 PM"].map((time, i) =>
      slot(`b${i}`, String(10 + i), `Student ${i}`, time),
    );
    mockApi({ "GET /advisors/bill/dashboard": json({ ...FULL, schedule: busy }), ...APPOINTMENTS });
    await renderApp({ session: ADVISOR, url: "/advisor" });

    // Act
    const next = await screen.findByTestId("schedule-next");

    // Assert
    expect(within(next).getByText("Student 0")).toBeOnTheScreen();
    expect(within(next).getByText("in 30 min")).toBeOnTheScreen();
    expect(screen.getAllByTestId("schedule-row").map((r) => within(r).getByText(/^Student/).props.children)).toEqual([
      "Student 1",
      "Student 2",
      "Student 3",
    ]);
    expect(screen.getByText("+2 more")).toBeOnTheScreen();
    expect(screen.queryByText("Student 4")).toBeNull();
    await fireEvent.press(screen.getByRole("link", { name: "See 2 more on the full schedule" }));
    expect(await screen.findByText("0 sessions")).toBeOnTheScreen();
    expect(screen).toHavePathname("/advisor/appointments");
  });

  test("a session that is over leaves the card, and the next one still to come is marked", async () => {
    // Arrange
    jest.useFakeTimers({ now: new Date(2026, 11, 7, 14, 40) });
    mockApi({ "GET /advisors/bill/dashboard": json(FULL) });

    // Act
    await renderApp({ session: ADVISOR, url: "/advisor" });

    // Assert
    const next = await screen.findByTestId("schedule-next");
    expect(within(next).getByText("Riley Boudreaux")).toBeOnTheScreen();
    expect(within(next).getByText("in 50 min")).toBeOnTheScreen();
    expect(screen.queryByRole("link", { name: "Open Morgan Thibodaux" })).toBeNull();
    expect(screen.queryAllByTestId("schedule-row")).toHaveLength(0);
  });

  test("the countdown moves on as time passes, and reads Now once the session starts", async () => {
    // Arrange
    jest.useFakeTimers({ now: new Date(2026, 11, 7, 13, 18) });
    mockApi({ "GET /advisors/bill/dashboard": json(FULL) });
    await renderApp({ session: ADVISOR, url: "/advisor" });
    const next = await screen.findByTestId("schedule-next");
    expect(within(next).getByText("in 42 min")).toBeOnTheScreen();

    // Act
    await act(async () => {
      jest.advanceTimersByTime(2 * NOW_TICK_MS);
    });
    const afterAMinute = within(screen.getByTestId("schedule-next")).getByTestId("schedule-next-countdown").props.children;
    await act(async () => {
      jest.advanceTimersByTime(41 * 60_000);
    });

    // Assert
    expect(afterAMinute).toBe("in 41 min");
    expect(within(screen.getByTestId("schedule-next")).getByText("Now")).toBeOnTheScreen();
  });

  test("loading the console schedules a reminder 10 minutes before each session to come", async () => {
    // Arrange
    jest.useFakeTimers({ now: MORNING });
    const scheduled = jest.spyOn(Notifications, "scheduleNotificationAsync");
    mockApi({ "GET /advisors/bill/dashboard": json(FULL) });

    // Act
    await renderApp({ session: ADVISOR, url: "/advisor" });
    await screen.findByTestId("schedule-next");
    await act(async () => {});

    // Assert
    expect(scheduled.mock.calls.map(([r]) => [r.content.body, r.trigger.date])).toEqual([
      ["Morgan Thibodaux at 2:00 PM", new Date(2026, 11, 7, 13, 50)],
      ["Riley Boudreaux at 3:30 PM", new Date(2026, 11, 7, 15, 20)],
    ]);
  });

  test("tapping a schedule row opens that student's record", async () => {
    // Arrange
    jest.useFakeTimers({ now: MORNING });
    mockApi({ "GET /advisors/bill/dashboard": json(FULL), "GET /advisor/students/4": json(record(4, "Riley Boudreaux")) });
    await renderApp({ session: ADVISOR, url: "/advisor" });

    // Act
    await fireEvent.press(await screen.findByRole("link", { name: "Open Riley Boudreaux" }));

    // Assert
    expect(await screen.findByText("student4@tulane.edu")).toBeOnTheScreen();
    expect(screen).toHavePathname("/advisor-records/student");
  });

  test("New appointment opens the appointments screen with the booking form first", async () => {
    // Arrange
    mockApi({ "GET /advisors/bill/dashboard": json(FULL), ...APPOINTMENTS });
    await renderApp({ session: ADVISOR, url: "/advisor" });

    // Act
    await fireEvent.press(await screen.findByRole("button", { name: "New appointment" }));

    // Assert
    expect(await screen.findByRole("button", { name: "Book appointment" })).toBeOnTheScreen();
    expect(screen).toHavePathname("/advisor/appointments");
    expect(headings()).toEqual(["Book a session", "Booked"]);
  });

  test("View full schedule opens the appointments screen with the bookings first", async () => {
    // Arrange
    mockApi({ "GET /advisors/bill/dashboard": json(FULL), ...APPOINTMENTS });
    await renderApp({ session: ADVISOR, url: "/advisor" });

    // Act
    await fireEvent.press(await screen.findByRole("link", { name: "View full schedule" }));

    // Assert
    expect(await screen.findByText("0 sessions")).toBeOnTheScreen();
    expect(screen).toHavePathname("/advisor/appointments");
    expect(headings()).toEqual(["Booked", "Book a session"]);
  });

  test("the top firm card shows the placement, fit and hiring figures", async () => {
    // Arrange
    mockApi({ "GET /advisors/bill/dashboard": json(FULL) });

    // Act
    await renderApp({ session: ADVISOR, url: "/advisor" });

    // Assert
    expect(await screen.findByText("Morgan's top firm pick")).toBeOnTheScreen();
    expect(screen.getByLabelText("Goldman Sachs logo")).toBeOnTheScreen();
    expect(screen.queryByText("GS")).toBeNull();
    expect(screen.getByText("IB Summer Analyst · NYC")).toBeOnTheScreen();
    expect(screen.getByText("Freeman placement")).toBeOnTheScreen();
    expect(screen.getByText("73%")).toBeOnTheScreen();
    expect(screen.getByText("Morgan's fit")).toBeOnTheScreen();
    expect(screen.getByText("82%")).toBeOnTheScreen();
    expect(screen.getByText("Hired from Tulane '24")).toBeOnTheScreen();
    expect(screen.getByText("5 in IBD role")).toBeOnTheScreen();
  });

  test("each concern carries its tone dot, and each strategy is its own card", async () => {
    // Arrange
    mockApi({ "GET /advisors/bill/dashboard": json(FULL) });

    // Act
    await renderApp({ session: ADVISOR, url: "/advisor" });

    // Assert
    expect(await screen.findByText("Morgan is concerned about")).toBeOnTheScreen();
    expect(screen.getByText("Networking: Few contacts on the Street")).toBeOnTheScreen();
    expect(screen.getByTestId("tone-dot-Networking")).toHaveStyle({ backgroundColor: "#e11d48" });
    expect(screen.getByTestId("tone-dot-Technicals")).toHaveStyle({ backgroundColor: "#f59e0b" });
    const cards = screen.getAllByTestId("strategy-card");
    expect(cards).toHaveLength(2);
    expect(within(cards[1]).getByText("Book a mock interview")).toBeOnTheScreen();
  });

  test("the alumni radar draws each alum as an icon labelled with their name", async () => {
    // Arrange
    mockApi({ "GET /advisors/bill/dashboard": json(FULL) });

    // Act
    await renderApp({ session: ADVISOR, url: "/advisor" });

    // Assert
    expect(await screen.findAllByLabelText("Jules Landry")).not.toHaveLength(0);
    expect(screen.getByLabelText("Ada Fontenot")).toHaveProp("accessibilityRole", "image");
  });

  test("the next student's alumni conversations draw each alum as an icon", async () => {
    // Arrange
    mockApi({ "GET /advisors/bill/dashboard": json(DASH) });

    // Act
    await renderApp({ session: ADVISOR, url: "/advisor" });

    // Assert
    expect(await screen.findByLabelText("Jules Landry")).toHaveProp("accessibilityRole", "image");
    expect(screen.queryByText("JL")).toBeNull();
  });

  test("the alumni radar offers Draft intro only where an alum matches a student", async () => {
    // Arrange
    mockApi({ "GET /advisors/bill/dashboard": json(FULL) });

    // Act
    await renderApp({ session: ADVISOR, url: "/advisor" });

    // Assert
    expect(await screen.findByRole("link", { name: "Draft intro to Jules Landry" })).toBeOnTheScreen();
    expect(screen.queryByRole("link", { name: "Draft intro to Ada Fontenot" })).toBeNull();
    expect(screen.getByText("2 matching students")).toBeOnTheScreen();
  });

  test("View all and Draft intro open the alumni directory", async () => {
    // Arrange
    mockApi({ "GET /advisors/bill/dashboard": json(FULL), "GET /advisor/alumni": json([]) });
    await renderApp({ session: ADVISOR, url: "/advisor" });
    await fireEvent.press(await screen.findByRole("link", { name: "View all alumni" }));
    expect(await screen.findByText("Alumni Database")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Back" }));

    // Act
    await fireEvent.press(await screen.findByRole("link", { name: "Draft intro to Jules Landry" }));

    // Assert
    expect(await screen.findByText("Alumni Database")).toBeOnTheScreen();
    expect(screen).toHavePathname("/advisor-records/alumni");
  });
});

/* A whole console: a next student with a booked appointment, two on today's schedule. */
const FULL = {
  ...DASH,
  nextAppointment: { time: "2:00 PM", studentId: "3" },
  nextStudent: {
    ...DASH.nextStudent,
    adjacentPaths: [
      { title: "Private Equity", fitPercent: 74 },
      { title: "Corporate Development", fitPercent: 61 },
    ],
    concerns: [
      { title: "Networking", detail: "Few contacts on the Street", tone: "rose" },
      { title: "Technicals", detail: "Shaky on DCF", tone: "amber" },
    ],
    firms: [{ mark: "GS", name: "Goldman Sachs" }],
    strategies: [
      { number: "01", text: "Rehearse the technicals" },
      { number: "02", text: "Book a mock interview" },
    ],
  },
  schedule: [
    { id: "a1", studentId: "3", studentName: "Morgan Thibodaux", initials: "MT", time: "2:00 PM", major: "Finance", year: "Junior", gpa: 3.6, track: "Investment Banking", tags: ["First session"] },
    { id: "a2", studentId: "4", studentName: "Riley Boudreaux", initials: "RB", time: "3:30 PM", major: "Finance", year: "Senior", gpa: 3.2, track: "Consulting", tags: ["Resume review"] },
  ],
  alumniRadar: [
    { name: "Jules Landry", initials: "JL", school: "Freeman '19", newRole: "VP, Goldman", city: "New York", matches: 2, matchLabel: "2 matching students" },
    { name: "Ada Fontenot", initials: "AF", school: "Engineering '21", newRole: "Engineer", city: "Austin", matches: 0, matchLabel: "No open match" },
  ],
};

/* 9:00 AM on Dec 7, 2026, in the phone's local time: before every session on FULL's schedule */
const MORNING = new Date(2026, 11, 7, 9, 0);

/** A row of the dashboard's schedule. */
const slot = (id, studentId, studentName, time) => ({
  id, studentId, studentName, initials: "ST", time, major: "Finance", year: "Junior", gpa: 3.5, track: "Consulting", tags: [],
});

const APPOINTMENTS = { "GET /advisor/appointments": json([]), "GET /advisor/students": json([]) };

/** A student record as GET /advisor/students/{id} returns it. */
const record = (id, name) => ({ id, name, email: `student${id}@tulane.edu`, submissions: [], conversations: [], appointments: [] });

/** The booking form's and the bookings' headings, in the order they are drawn. */
const headings = () => screen.getAllByText(/^(Book a session|Booked)$/).map((el) => el.props.children);
