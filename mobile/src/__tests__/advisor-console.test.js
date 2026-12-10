import { act, fireEvent, screen, within } from "@testing-library/react-native";
import * as Notifications from "expo-notifications";
import { ADVISOR, backToRealTimers, json, mockApi, renderApp } from "../testing/renderApp";

/* The old console's cases, each rewritten to the Today that replaced it (SCRUM-257).
   The pre-brief, top firm, strategies, adjacent paths, New appointment and the insight
   links card are gone, and their cases with them. Names are fixtures. */

/* 9:00 AM on Dec 7, 2026, in the phone's local time: before every session on the board */
const MORNING = new Date(2026, 11, 7, 9, 0);
const at = (h, m) => new Date(2026, 11, 7, h, m).toISOString();

/** A board entry, as GET /advisor/appointments gives it. */
const entry = (id, studentId, studentName, startsAt, tags = []) => ({
  id, studentId, studentName, initials: "ST", startsAt, tags, notes: null, endedAt: null,
});

const BOARD = [entry(1, 3, "Morgan Thibodaux", at(14, 0), ["First session"]), entry(2, 4, "Riley Boudreaux", at(15, 30), ["Resume review"])];

/** The dashboard: its schedule names today's sessions (with the clock time the reminders read). */
const dashboard = (board, over = {}) => ({
  advisor: { studentCount: 3, appointmentCount: board.length },
  schedule: board.map((a) => ({
    id: String(a.id),
    studentId: String(a.studentId),
    studentName: a.studentName,
    time: new Date(a.startsAt).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }),
    tags: a.tags,
  })),
  alumniRadar: [
    { name: "Jules Landry", initials: "JL", school: "Freeman '19", newRole: "VP, Goldman", city: "New York", matches: 2, matchLabel: "2 matching students", character: null },
    { name: "Ada Fontenot", initials: "AF", school: "Engineering '21", newRole: "Engineer", city: "Austin", matches: 0, matchLabel: "No open match", character: null },
  ],
  ...over,
});

/** A student record as GET /advisor/students/{id} returns it. */
const record = (id, name, over = {}) => ({
  id, name, email: `student${id}@tulane.edu`, classYear: "Junior", submissions: [], conversations: [], appointments: [],
  applications: [], resume: null, hasResume: false, concerns: [], ...over,
});

const MORGAN = record(3, "Morgan Thibodaux", {
  conversations: [{ name: "Jules Landry", role: "VP", status: "reply", statusLabel: "Replied", snippet: "Glad to.", character: null }],
  concerns: [
    { title: "Networking", detail: "Few contacts on the Street", tone: "rose" },
    { title: "Technicals", detail: "Shaky on DCF", tone: "amber" },
  ],
});

function routes(board = BOARD, over = {}) {
  return {
    "GET /advisors/bill/dashboard": json(dashboard(board)),
    "GET /advisor/appointments": json(board),
    "GET /advisor/students/3": json(MORGAN),
    "GET /advisor/students/4": json(record(4, "Riley Boudreaux")),
    "GET /advisor/students": json([{ id: 4, name: "Riley Boudreaux", email: "student4@tulane.edu", submissionCount: 0 }]),
    "GET /advisor/logs": json([]),
    "GET /me/huddle": json(null, 204),
    ...over,
  };
}

async function openToday({ now = MORNING, board = BOARD, api = {} } = {}) {
  jest.useFakeTimers({ now });
  mockApi(routes(board, api));
  await renderApp({ session: ADVISOR, url: "/advisor" });
  await screen.findByTestId("prep-sheet");
}

describe("the advisor console, now Today", () => {
  afterEach(async () => {
    await backToRealTimers();
  });

  test("the prep sheet lists who the next student is talking to, each alum drawn as an icon", async () => {
    // Arrange
    await openToday();

    // Act
    const sheet = screen.getByTestId("prep-sheet");

    // Assert
    expect(await within(sheet).findByText("5. Talking to")).toBeOnTheScreen();
    expect(within(sheet).getByText("1 alum")).toBeOnTheScreen();
    expect(within(sheet).getByLabelText("Jules Landry")).toHaveProp("accessibilityRole", "image");
    expect(within(sheet).getByText("Replied")).toBeOnTheScreen();
    expect(within(sheet).queryByText("JL")).toBeNull();
  });

  test("Open record on the prep sheet opens the next student's record", async () => {
    // Arrange
    await openToday();

    // Act
    await fireEvent.press(within(screen.getByTestId("prep-sheet")).getByRole("button", { name: "Open record" }));

    // Assert
    expect(await screen.findByText("student3@tulane.edu · Class of Junior")).toBeOnTheScreen();
    expect(screen).toHavePathname("/advisor-records/student");
  });

  test("the strip marks the next session and lists every other one today", async () => {
    // Arrange
    const board = [
      ...BOARD,
      ...[0, 1, 2, 3].map((i) => entry(10 + i, 20 + i, `Student ${i}`, at(16 + Math.floor(i / 2), (i % 2) * 30))),
    ];

    // Act
    await openToday({ board });

    // Assert
    const strip = screen.getByTestId("today-strip");
    expect(within(strip).getAllByTestId(/^strip-session-/)).toHaveLength(6);
    expect(within(screen.getByTestId("strip-session-1")).getByText("Next")).toBeOnTheScreen();
    expect(within(strip).getAllByText("Next")).toHaveLength(1);
    expect(within(strip).getByText("Student 3")).toBeOnTheScreen();
    expect(screen.getByText("6 sessions")).toBeOnTheScreen();
  });

  test("a session that is over is ticked, and the next one still to come takes the pill", async () => {
    // Arrange
    const now = new Date(2026, 11, 7, 14, 40);

    // Act
    await openToday({ now });

    // Assert
    const who = await screen.findByTestId("pill-who");
    expect(within(who).getByText("Meet Riley at 3:30 PM")).toBeOnTheScreen();
    expect(within(screen.getByTestId("pill-time")).getByLabelText("Starts in 00:50:00")).toBeOnTheScreen();
    expect(within(screen.getByTestId("strip-session-1")).getByLabelText("Done")).toBeOnTheScreen();
    expect(within(screen.getByTestId("strip-session-2")).getByText("Next")).toBeOnTheScreen();
  });

  test("the countdown moves on as time passes, and reads Now once the session starts", async () => {
    // Arrange
    await openToday({ now: new Date(2026, 11, 7, 13, 18) });
    expect(within(screen.getByTestId("pill-time")).getByLabelText("Starts in 00:42:00")).toBeOnTheScreen();

    // Act
    await act(async () => {
      jest.advanceTimersByTime(60_000);
    });
    const afterAMinute = within(screen.getByTestId("pill-time")).queryByLabelText("Starts in 00:41:00");
    await act(async () => {
      jest.advanceTimersByTime(41 * 60_000);
    });

    // Assert
    expect(afterAMinute).toBeOnTheScreen();
    expect(within(screen.getByTestId("pill-time")).getByText("Now")).toBeOnTheScreen();
    expect(within(screen.getByTestId("prep-sheet")).getByText("Started at 2:00 PM")).toBeOnTheScreen();
  });

  test("loading Today schedules a reminder 10 minutes before each session to come", async () => {
    // Arrange
    const scheduled = jest.spyOn(Notifications, "scheduleNotificationAsync");

    // Act
    await openToday();
    await act(async () => {});

    // Assert
    expect(scheduled.mock.calls.map(([r]) => [r.content.body, r.trigger.date])).toEqual([
      ["Morgan Thibodaux at 2:00 PM", new Date(2026, 11, 7, 13, 50)],
      ["Riley Boudreaux at 3:30 PM", new Date(2026, 11, 7, 15, 20)],
    ]);
  });

  test("Open beside a student who needs attention opens their record", async () => {
    // Arrange
    await openToday();

    // Act
    await fireEvent.press(screen.getByRole("link", { name: "Open Riley Boudreaux" }));

    // Assert
    expect(await screen.findByText("student4@tulane.edu · Class of Junior")).toBeOnTheScreen();
    expect(screen).toHavePathname("/advisor-records/student");
  });

  test("All sessions opens the Sessions view", async () => {
    // Arrange
    await openToday();

    // Act
    await fireEvent.press(within(screen.getByTestId("today-hero")).getByRole("link", { name: "All sessions" }));

    // Assert
    expect(screen).toHavePathname("/advisor");
    expect(screen).toHaveSearchParams({ view: "sessions" });
  });

  test("each of the next student's concerns carries its tone dot", async () => {
    // Arrange
    await openToday();

    // Act
    const sheet = screen.getByTestId("prep-sheet");

    // Assert
    expect(await within(sheet).findByText("Few contacts on the Street")).toBeOnTheScreen();
    expect(within(sheet).getByTestId("tone-dot-Networking")).toHaveStyle({ backgroundColor: "#e11d48" });
    expect(within(sheet).getByTestId("tone-dot-Technicals")).toHaveStyle({ backgroundColor: "#f59e0b" });
  });

  test("the alumni radar draws each alum as a card with an icon labelled with their name", async () => {
    // Arrange
    await openToday();

    // Act
    const radar = screen.getByTestId("tour-target-radar");

    // Assert
    expect(within(radar).getAllByTestId("radar-card")).toHaveLength(2);
    expect(within(radar).getByLabelText("Ada Fontenot")).toHaveProp("accessibilityRole", "image");
    expect(within(radar).getByText("2 matching students")).toBeOnTheScreen();
    expect(within(radar).getByText("Freeman '19 · New York")).toBeOnTheScreen();
  });

  test("the alumni radar offers Draft intro only where an alum matches, and it opens the alumni in Messages", async () => {
    // Arrange
    await openToday();
    expect(screen.queryByRole("link", { name: "Draft intro to Ada Fontenot" })).toBeNull();

    // Act
    await fireEvent.press(screen.getByRole("link", { name: "Draft intro to Jules Landry" }));

    // Assert
    expect(screen).toHavePathname("/advisor/messages");
  });
});
