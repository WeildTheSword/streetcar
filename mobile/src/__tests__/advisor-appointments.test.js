import { fireEvent, screen, waitFor, within } from "@testing-library/react-native";
import { ADVISOR, backToRealTimers, bodiesSent, json, mockApi, renderApp } from "../testing/renderApp";
import { localToIso } from "../components/advisor/format";

/* Today > Sessions (A19 to A21) as Avery sees it at 10:48 AM on Dec 7, 2026 (the
   phone's local time). Names are fixtures. */
const NOW = new Date(2026, 11, 7, 10, 48);
const on = (month, day, h, m) => new Date(2026, month, day, h, m).toISOString();
const AVERY = { ...ADVISOR, displayName: "Avery Stone" };

const STUDENTS = [
  { id: 11, name: "Alex Park", email: "alex@tulane.edu", submissionCount: 1 },
  { id: 12, name: "Morgan Thibodaux", email: "morgan@tulane.edu", submissionCount: 1 },
  { id: 13, name: "Riley Boudreaux", email: "riley@tulane.edu", submissionCount: 0 },
];

const ALEX = {
  id: 1, studentId: 11, studentName: "Alex Park", initials: "AP", startsAt: on(11, 7, 10, 0),
  tags: ["Stripe product sense prep"], notes: "Walked the product case.", endedAt: on(11, 7, 10, 30),
};
const MORGAN = {
  id: 2, studentId: 12, studentName: "Morgan Thibodaux", initials: "MT", startsAt: on(11, 7, 11, 30),
  tags: ["Round 2 prep", "Resume review"], notes: null, endedAt: null,
};
const RILEY = {
  id: 3, studentId: 13, studentName: "Riley Boudreaux", initials: "RB", startsAt: on(11, 8, 15, 45),
  tags: ["Mock product interview"], notes: null, endedAt: null,
};
const PAST = {
  id: 9, studentId: 12, studentName: "Morgan Thibodaux", initials: "MT", startsAt: on(10, 4, 10, 0),
  tags: ["Resume review"], notes: "Tightened the resume.", endedAt: on(10, 4, 10, 30),
};
/* out of order, as the server may send them */
const BOARD = [RILEY, PAST, MORGAN, ALEX];

const PERFORMANCE = {
  appointmentsTotal: 18, completed: 13, upcoming: 5, thisWeek: 5,
  students: 4, studentsSeen: 3, coveragePercent: 75,
  weeks: [{ weekStart: "2026-12-07", appointments: 5 }, { weekStart: "2026-11-30", appointments: 3 }],
};

function routes(overrides = {}) {
  return {
    "GET /advisor/appointments": json(BOARD),
    "GET /advisor/students": json(STUDENTS),
    "GET /advisor/insights/performance": json(PERFORMANCE),
    "GET /me/huddle": json(null, 204),
    ...overrides,
  };
}

const openSessions = async (api = {}, url = "/advisor?view=sessions") => {
  jest.useFakeTimers({ now: NOW });
  const fetchMock = mockApi(routes(api));
  await renderApp({ session: AVERY, url });
  await screen.findByTestId("sessions-booked");
  return fetchMock;
};

const sheet = () => screen.getByTestId("book-session");

/** Fills the Book a session sheet: Morgan, Dec 14 at 11:30 AM, and `tags`. */
async function fillBooking(tags = "Mock technical screen") {
  await fireEvent.press(within(sheet()).getByRole("button", { name: "Student, Choose a student" }));
  await fireEvent.changeText(within(sheet()).getByLabelText("Search students"), "mor");
  await fireEvent.press(within(sheet()).getByRole("button", { name: "Morgan Thibodaux" }));
  await fireEvent.press(within(sheet()).getByRole("button", { name: "Date and time, Not set" }));
  await fireEvent.press(screen.getByRole("button", { name: "Mon, Dec 14" }));
  await fireEvent.press(screen.getByRole("button", { name: "11 AM" }));
  await fireEvent.press(screen.getByRole("button", { name: "30" }));
  await fireEvent.press(screen.getByRole("button", { name: "Done" }));
  await fireEvent.changeText(within(sheet()).getByLabelText("Tags"), tags);
}

describe("the advisor's Sessions", () => {
  afterEach(async () => {
    await backToRealTimers();
  });

  test("Sessions shows inline under the views, with its own heading and line", async () => {
    // Arrange
    await openSessions();

    // Act
    const views = screen.getByTestId("today-views");

    // Assert
    expect(screen).toHavePathname("/advisor");
    expect(within(views).getByRole("button", { name: "Sessions" })).toBeSelected();
    expect(screen.getByText("SESSIONS.")).toBeOnTheScreen();
    expect(screen.getByText("TWO TODAY. MORGAN IS NEXT.")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Book a session" })).toHaveStyle({ minHeight: 44 });
  });

  test("the four tiles sit two by two with the term's numbers", async () => {
    // Arrange
    await openSessions();

    // Act
    const rows = await screen.findAllByTestId("tile-row");

    // Assert
    expect(rows).toHaveLength(2);
    expect(within(rows[0]).getByText("Sessions this term")).toBeOnTheScreen();
    expect(within(rows[0]).getByText("18")).toBeOnTheScreen();
    expect(within(rows[0]).getByText("13 completed")).toBeOnTheScreen();
    expect(within(rows[0]).getByText("Upcoming")).toBeOnTheScreen();
    expect(within(rows[1]).getByText("This week")).toBeOnTheScreen();
    expect(within(rows[1]).getByText("75%")).toBeOnTheScreen();
    expect(within(rows[1]).getByText("3 of 4 students seen")).toBeOnTheScreen();
  });

  test("Booked lists the sessions soonest first, grouped by day, with tags, Done and notes", async () => {
    // Arrange
    await openSessions();

    // Act
    const booked = screen.getByTestId("sessions-booked");
    const days = within(booked).getAllByTestId("session-day").map((heading) => heading.props.children);

    // Assert
    expect(within(booked).getByText("Soonest first")).toBeOnTheScreen();
    expect(days).toEqual(["Today, Mon Dec 7", "Tue Dec 8", "Past sessions"]);
    const alex = within(booked).getByTestId("session-1");
    expect(within(alex).getByText("10:00 AM")).toBeOnTheScreen();
    expect(within(alex).getByText("Stripe product sense prep")).toBeOnTheScreen();
    expect(within(alex).getByText("Done")).toBeOnTheScreen();
    expect(within(alex).getByText("Walked the product case.")).toBeOnTheScreen();
    expect(within(alex).queryByRole("button", { name: "Cancel" })).toBeNull();
    const morgan = within(booked).getByTestId("session-2");
    expect(within(morgan).getByText("Round 2 prep")).toBeOnTheScreen();
    expect(within(morgan).getByRole("button", { name: "Cancel" })).toHaveStyle({ minHeight: 44 });
    const past = within(booked).getByTestId("session-9");
    expect(within(past).getByText("Wed Nov 4, 10:00 AM")).toBeOnTheScreen();
    expect(within(past).getByText("Tightened the resume.")).toBeOnTheScreen();
  });

  test("Cancel asks Confirm cancel or Keep, and Confirm cancel removes the session", async () => {
    // Arrange
    const fetchMock = await openSessions({ "DELETE /advisor/appointments/2": json(null, 204) });
    await fireEvent.press(within(screen.getByTestId("session-2")).getByRole("button", { name: "Cancel" }));

    // Act
    await fireEvent.press(within(screen.getByTestId("session-2")).getByRole("button", { name: "Confirm cancel" }));

    // Assert
    await waitFor(() => expect(screen.queryByTestId("session-2")).toBeNull());
    expect(bodiesSent(fetchMock, "DELETE", "/advisor/appointments/2")).toHaveLength(1);
  });

  test("Keep backs out of a cancel", async () => {
    // Arrange
    const fetchMock = await openSessions();
    const row = screen.getByTestId("session-2");
    await fireEvent.press(within(row).getByRole("button", { name: "Cancel" }));
    expect(within(row).getByRole("button", { name: "Keep" })).toBeOnTheScreen();

    // Act
    await fireEvent.press(within(row).getByRole("button", { name: "Keep" }));

    // Assert
    expect(within(row).getByRole("button", { name: "Cancel" })).toBeOnTheScreen();
    expect(within(row).queryByRole("button", { name: "Confirm cancel" })).toBeNull();
    expect(bodiesSent(fetchMock, "DELETE", "/advisor/appointments/2")).toHaveLength(0);
  });

  test("Book a session opens the sheet; with no student or time it asks for both and sends nothing", async () => {
    // Arrange
    const fetchMock = await openSessions();
    await fireEvent.press(screen.getByRole("button", { name: "Book a session" }));

    // Act
    await fireEvent.press(within(sheet()).getByRole("button", { name: "Book session" }));

    // Assert
    expect(within(sheet()).getByText("Choose a student and a date and time.")).toBeOnTheScreen();
    expect(bodiesSent(fetchMock, "POST", "/advisor/appointments")).toHaveLength(0);
  });

  test("Book session posts the student, the picked time and the tags, then marks the new row Just booked", async () => {
    // Arrange
    const created = { ...MORGAN, id: 20, startsAt: on(11, 14, 11, 30), tags: ["Mock technical screen"] };
    const fetchMock = await openSessions({ "POST /advisor/appointments": json(created, 201) });
    await fireEvent.press(screen.getByRole("button", { name: "Book a session" }));
    await fillBooking();

    // Act
    await fireEvent.press(within(sheet()).getByRole("button", { name: "Book session" }));

    // Assert
    expect(bodiesSent(fetchMock, "POST", "/advisor/appointments")).toEqual([
      { studentId: 12, startsAt: new Date(2026, 11, 14, 11, 30).toISOString(), tags: "Mock technical screen" },
    ]);
    const row = await screen.findByTestId("session-20");
    expect(within(row).getByText("Just booked")).toBeOnTheScreen();
    expect(screen.getByText("Mon Dec 14")).toBeOnTheScreen();
    await waitFor(() => expect(screen.queryByTestId("book-session")).toBeNull());
  });

  test("a booking that fails asks to try again", async () => {
    // Arrange
    await openSessions({ "POST /advisor/appointments": json({}, 500) });
    await fireEvent.press(screen.getByRole("button", { name: "Book a session" }));
    await fillBooking();

    // Act
    await fireEvent.press(within(sheet()).getByRole("button", { name: "Book session" }));

    // Assert
    expect(await within(sheet()).findByText("Unable to book that session. Please try again.")).toBeOnTheScreen();
  });

  test("the old appointments page opens Sessions under Today", async () => {
    // Arrange and Act
    await openSessions({}, "/advisor/appointments");

    // Assert
    await waitFor(() => expect(screen).toHavePathname("/advisor"));
    expect(screen).toHaveSearchParams({ view: "sessions" });
    expect(screen.getByText("SESSIONS.")).toBeOnTheScreen();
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
