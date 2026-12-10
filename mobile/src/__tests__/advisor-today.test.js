import { StyleSheet } from "react-native";
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react-native";
import { ADVISOR, backToRealTimers, bodiesSent, json, mockApi, renderApp } from "../testing/renderApp";

/* Today reads the latest conversations from the live chat; its stream stays shut */
jest.unmock("../lib/chatApi");
jest.mock("../lib/chatStream", () => ({ openStream: () => () => {} }));

/* Today as Avery sees it at 10:48 AM on Dec 7, 2026 (phone's local time): Alex at 10:00
   is finished, Morgan at 11:30 is next, Riley and Dana come later. Names are fixtures. */
const NOW = new Date(2026, 11, 7, 10, 48);
const at = (h, m) => new Date(2026, 11, 7, h, m).toISOString();
const AVERY = { ...ADVISOR, displayName: "Avery Stone" };

const BOARD = [
  { id: 3, studentId: 13, studentName: "Riley Boudreaux", initials: "RB", startsAt: at(14, 0), tags: [], notes: null, endedAt: null },
  { id: 1, studentId: 11, studentName: "Alex Park", initials: "AP", startsAt: at(10, 0), tags: [], notes: null, endedAt: at(10, 30) },
  { id: 2, studentId: 12, studentName: "Morgan Thibodaux", initials: "MT", startsAt: at(11, 30), tags: ["Round 2 prep", "Resume review"], notes: null, endedAt: null },
  { id: 4, studentId: 14, studentName: "Dana Guidry", initials: "DG", startsAt: at(15, 30), tags: [], notes: null, endedAt: null },
  /* another day's session: never on Today */
  { id: 9, studentId: 12, studentName: "Morgan Thibodaux", initials: "MT", startsAt: "2026-11-04T16:00:00Z", tags: ["Resume review"], notes: null, endedAt: "2026-11-04T16:30:00Z" },
];

const DASHBOARD = {
  advisor: { studentCount: 4, appointmentCount: 5 },
  schedule: [1, 2, 3, 4].map((id) => ({ id: String(id), studentId: String(10 + id), studentName: "x", time: "1:00 PM", tags: [] })),
  alumniRadar: [
    { name: "Jules Landry", initials: "JL", school: "Freeman '19", newRole: "VP, Goldman", city: "New York", matches: 2, matchLabel: "2 students", character: null },
    { name: "Ada Fontenot", initials: "AF", school: "Engineering '21", newRole: "Engineer", city: "Austin", matches: 0, matchLabel: "No open match", character: null },
  ],
};

/** Morgan's record as GET /advisor/students/12 gives it. */
const MORGAN = {
  id: 12,
  name: "Morgan Thibodaux",
  email: "morgan@tulane.edu",
  classYear: "Junior",
  submissions: [{ id: 5, major: "Finance", gpa: 3.6, careerGoal: "Investment Banker", createdAt: "2026-10-01T12:00:00Z" }],
  conversations: [
    { name: "Jules Landry", role: "VP, Goldman", status: "reply", statusLabel: "Replied", snippet: "Happy to help.", character: null },
  ],
  appointments: [
    { id: 9, startsAt: "2026-11-04T16:00:00Z", tags: ["Resume review"], notes: null },
    { id: 2, startsAt: at(11, 30), tags: ["Round 2 prep"], notes: null },
  ],
  applications: [
    { id: 1, company: "Evercore", roleTitle: "Analyst", status: "applied", appliedOn: "2026-11-20", updatedAt: "2026-11-20T12:00:00Z" },
    { id: 2, company: "Stifel", roleTitle: "IB Summer Analyst", status: "offer", appliedOn: "2026-10-01", updatedAt: "2026-11-20T12:00:00Z" },
  ],
  resume: null,
  hasResume: false,
  concerns: [{ title: "The technical screen", detail: "Froze on an LBO walk-through.", tone: "rose" }],
};

const EMPTY_RECORD = {
  id: 12, name: "Morgan Thibodaux", email: "morgan@tulane.edu", classYear: null,
  submissions: [], conversations: [], appointments: [], applications: [], resume: null, hasResume: false, concerns: [],
};

const STUDENTS = [
  { id: 11, name: "Alex Park", email: "alex@tulane.edu", submissionCount: 1 },
  { id: 12, name: "Morgan Thibodaux", email: "morgan@tulane.edu", submissionCount: 1 },
  { id: 15, name: "Diego Ramirez", email: "diego@tulane.edu", submissionCount: 0 },
];

const LOGS = [
  { type: "resume", actor: "Morgan Thibodaux", detail: "Uploaded a resume PDF.", at: at(10, 45) },
  { type: "conversation", actor: "Jules Landry", detail: "Replied to Morgan Thibodaux.", at: at(10, 36) },
  { type: "application", actor: "Alex Park", detail: "Stripe moved to Interview.", at: at(9, 48) },
  { type: "signup", actor: "Diego Ramirez", detail: "Created a student account.", at: at(8, 0) },
  { type: "submission", actor: "Riley Boudreaux", detail: "Submitted a profile.", at: at(7, 0) },
  { type: "signup", actor: "Sixth Person", detail: "The sixth entry.", at: at(6, 0) },
];

const CONVERSATIONS = [
  {
    id: 70, other: { userId: 12, name: "Morgan Thibodaux", role: "STUDENT", character: null },
    lastMessage: { id: 1, body: "Could we spend part of today on the LBO?", mine: false, sentAt: at(9, 2) },
    unreadCount: 1, updatedAt: at(9, 2),
  },
  {
    id: 71, other: { userId: 30, name: "Jules Landry", role: "ALUMNI", character: null },
    lastMessage: { id: 2, body: "Happy to run a drill.", mine: false, sentAt: at(8, 0) },
    unreadCount: 1, updatedAt: at(8, 0),
  },
];

/** A huddle under way with Morgan, for the 11:30 session. */
const HUDDLE = {
  appointmentId: 2,
  startsAt: at(11, 30),
  endsAt: at(12, 0),
  you: { id: 1, name: "Avery Stone", initials: "AS", role: "ADVISOR", character: null, joined: true },
  with: { id: 12, name: "Morgan Thibodaux", initials: "MT", role: "STUDENT", character: null, joined: true },
};

function routes(overrides = {}) {
  return {
    "GET /advisors/bill/dashboard": json(DASHBOARD),
    "GET /advisor/appointments": json(BOARD),
    "GET /advisor/students/12": json(MORGAN),
    "GET /advisor/students": json(STUDENTS),
    "GET /advisor/logs": json(LOGS),
    "GET /chat/conversations": json(CONVERSATIONS),
    "GET /me/huddle": json(null, 204),
    ...overrides,
  };
}

const open = async ({ now = NOW, url = "/advisor", api = {} } = {}) => {
  jest.useFakeTimers({ now });
  const fetchMock = mockApi(routes(api));
  await renderApp({ session: AVERY, url });
  await screen.findByTestId("prep-sheet");
  return fetchMock;
};

describe("the advisor's Today", () => {
  afterEach(async () => {
    await backToRealTimers();
  });

  test("the pill names the next meeting, the room and a countdown, on two rows", async () => {
    // Arrange
    await open();

    // Act
    const who = await screen.findByTestId("pill-who");
    const time = screen.getByTestId("pill-time");

    // Assert
    expect(within(who).getByText("Meet Morgan at 11:30 AM")).toBeOnTheScreen();
    expect(within(who).getByText("today in Goldring-Woldenberg 340")).toBeOnTheScreen();
    expect(within(who).getByRole("button", { name: "Message Morgan" })).toBeOnTheScreen();
    expect(within(who).getByLabelText("Morgan Thibodaux")).toBeOnTheScreen();
    expect(within(time).getByText("STARTS IN")).toBeOnTheScreen();
    expect(within(time).getByLabelText("Starts in 00:42:00")).toBeOnTheScreen();
  });

  test("the countdown in the pill moves on each second", async () => {
    // Arrange
    await open();

    // Act
    await act(async () => {
      jest.advanceTimersByTime(5000);
    });

    // Assert
    expect(within(screen.getByTestId("pill-time")).getByLabelText("Starts in 00:41:55")).toBeOnTheScreen();
  });

  test("the day strip lists today's sessions in time order, the done one ticked and struck, the next one outlined", async () => {
    // Arrange
    await open();

    // Act
    const strip = await screen.findByTestId("today-strip");

    // Assert
    expect(screen.getByText("4 sessions")).toBeOnTheScreen();
    expect(within(strip).getAllByTestId(/^strip-session-/).map((el) => el.props.testID)).toEqual([
      "strip-session-1",
      "strip-session-2",
      "strip-session-3",
      "strip-session-4",
    ]);
    const done = screen.getByTestId("strip-session-1");
    expect(within(done).getByLabelText("Done")).toBeOnTheScreen();
    expect(StyleSheet.flatten(within(done).getByText("Alex Park").props.style).textDecorationLine).toBe("line-through");
    const next = screen.getByTestId("strip-session-2");
    expect(StyleSheet.flatten(next.props.style).borderWidth).toBe(2);
    expect(within(next).getByText("Next")).toBeOnTheScreen();
    expect(StyleSheet.flatten(screen.getByTestId("strip-session-3").props.style).borderWidth).toBe(1);
  });

  test("the hero greets the advisor by first name, counts the sessions and names who is next", async () => {
    // Arrange
    await open();

    // Act
    const hero = await screen.findByTestId("today-hero");

    // Assert
    expect(within(hero).getByText("MORNING,\nAVERY.")).toBeOnTheScreen();
    expect(within(hero).getByText("FOUR SESSIONS TODAY. MORGAN IS NEXT.")).toBeOnTheScreen();
    expect(within(hero).getByText("4 students")).toBeOnTheScreen();
    expect(within(hero).getByText("1 needs a ticket")).toBeOnTheScreen();
    expect(within(hero).getByRole("button", { name: "Open record" })).toBeOnTheScreen();
    expect(within(hero).getByRole("button", { name: "Message Morgan" })).toBeOnTheScreen();
    expect(within(hero).getByRole("link", { name: "All sessions" })).toBeOnTheScreen();
  });

  test("the hero's Message button shrinks a name that does not fit rather than cutting it off", async () => {
    // Arrange
    await open();

    // Act
    const hero = await screen.findByTestId("today-hero");

    // Assert
    const label = within(hero).getByText("Message Morgan");
    expect(label.props.numberOfLines).toBe(1);
    expect(label.props.adjustsFontSizeToFit).toBe(true);
    expect(label.props.minimumFontScale).toBeLessThan(1);
  });

  test("one session today is counted in the singular", async () => {
    // Arrange
    const one = { ...DASHBOARD, schedule: [DASHBOARD.schedule[1]] };

    // Act
    await open({ api: { "GET /advisors/bill/dashboard": json(one) } });

    // Assert
    expect(await screen.findByText("ONE SESSION TODAY. MORGAN IS NEXT.")).toBeOnTheScreen();
    expect(screen.getByText("1 session")).toBeOnTheScreen();
  });

  test("Open record in the hero opens the next student's record", async () => {
    // Arrange
    await open();

    // Act
    await fireEvent.press(within(screen.getByTestId("today-hero")).getByRole("button", { name: "Open record" }));

    // Assert
    expect(await screen.findByText("morgan@tulane.edu · Junior")).toBeOnTheScreen();
    expect(screen).toHavePathname("/advisor-records/student");
  });

  test("Message in the hero opens the conversation with the next student", async () => {
    // Arrange
    const fetchMock = await open({
      api: {
        "POST /chat/conversations": json({ id: 70, other: CONVERSATIONS[0].other, lastMessage: null, unreadCount: 0, updatedAt: at(9, 2) }),
        "GET /chat/conversations/70/messages": json([]),
        "POST /chat/conversations/70/read": json({}),
      },
    });

    // Act
    await fireEvent.press(within(screen.getByTestId("today-hero")).getByRole("button", { name: "Message Morgan" }));

    // Assert
    await waitFor(() => expect(screen).toHavePathname("/messages/70"));
    expect(bodiesSent(fetchMock, "POST", "/chat/conversations")).toEqual([{ userId: 12 }]);
  });

  test("the views are Today, Sessions and Activity, and Today is chosen for an unknown view", async () => {
    // Arrange
    await open({ url: "/advisor?view=nonsense" });

    // Act
    const views = screen.getByTestId("today-views");

    // Assert
    expect(within(views).getByRole("button", { name: "Today" })).toBeSelected();
    expect(within(views).getByRole("button", { name: "Sessions" })).not.toBeSelected();
    expect(within(views).getByRole("button", { name: "Activity" })).not.toBeSelected();
  });

  test("choosing Sessions shows Sessions under the views, on Today's own route", async () => {
    // Arrange
    await open();

    // Act
    await fireEvent.press(within(screen.getByTestId("today-views")).getByRole("button", { name: "Sessions" }));

    // Assert
    expect(screen).toHavePathname("/advisor");
    expect(screen).toHaveSearchParams({ view: "sessions" });
    expect(await screen.findByText("SESSIONS.")).toBeOnTheScreen();
  });

  test("choosing Activity shows Activity under the views, on Today's own route", async () => {
    // Arrange
    await open();

    // Act
    await fireEvent.press(within(screen.getByTestId("today-views")).getByRole("button", { name: "Activity" }));

    // Assert
    expect(screen).toHavePathname("/advisor");
    expect(screen).toHaveSearchParams({ view: "activity" });
    expect(await screen.findByText("ACTIVITY.")).toBeOnTheScreen();
  });

  test("Next up names the place in the day and the next student's card", async () => {
    // Arrange
    await open();

    // Act
    const card = await screen.findByTestId("next-up");

    // Assert
    expect(within(card).getByText("Next up")).toBeOnTheScreen();
    expect(within(card).getByText("2 of 4 today")).toBeOnTheScreen();
    expect(within(card).getByText("Finance · Junior · 11:30 AM")).toBeOnTheScreen();
    expect(within(card).getByText("Morgan Thibodaux")).toBeOnTheScreen();
    expect(within(card).getByText("Investment Banker")).toBeOnTheScreen();
    expect(within(card).getByText("Round 2 prep")).toBeOnTheScreen();
    expect(within(card).getByText("Last session Nov 4: Resume review")).toBeOnTheScreen();
    expect(screen.getByTestId("tour-target-next-up")).toBeOnTheScreen();
  });

  test("the skyline is drawn under Next up", async () => {
    // Arrange
    await open();

    // Act
    const skyline = screen.getByTestId("skyline", { includeHiddenElements: true });

    // Assert
    expect(skyline).toBeOnTheScreen();
  });

  test("the prep sheet is built from the next student's own records, in its numbered order", async () => {
    // Arrange
    await open();

    // Act
    const sheet = screen.getByTestId("prep-sheet");

    // Assert
    expect(within(sheet).getByText("Up next · Prep sheet")).toBeOnTheScreen();
    expect(within(sheet).getByText("UP NEXT: MORGAN THIBODAUX, 11:30 AM")).toBeOnTheScreen();
    expect(within(sheet).getByText("What to know before your 11:30 with Morgan.")).toBeOnTheScreen();
    expect(within(sheet).getByText("Goldring-Woldenberg 340")).toBeOnTheScreen();
    expect(within(sheet).getByText("Starts in 42 min")).toBeOnTheScreen();
    expect(within(sheet).getByRole("button", { name: "Start huddle" })).toBeOnTheScreen();
    expect(within(sheet).getByRole("button", { name: "Open record" })).toBeOnTheScreen();
    expect(within(sheet).getAllByText(/^\d\. /).map((el) => el.props.children)).toEqual([
      "1. On the agenda",
      "2. Since your last session",
      "3. On their mind",
      "4. Goal and fit",
      "5. Talking to",
      "6. Applications",
    ]);
    expect(within(sheet).getByText("Since Nov 4")).toBeOnTheScreen();
    expect(within(sheet).getByText("1 new application")).toBeOnTheScreen();
    expect(within(sheet).getByText("Stifel made an offer")).toBeOnTheScreen();
    expect(within(sheet).getByText("Jules Landry replied")).toBeOnTheScreen();
    expect(within(sheet).getByText("The technical screen")).toBeOnTheScreen();
    expect(within(sheet).getByTestId("tone-dot-The technical screen")).toHaveStyle({ backgroundColor: "#e11d48" });
    expect(within(sheet).getByText("Finance · GPA 3.6")).toBeOnTheScreen();
    expect(within(sheet).getByText("Replied")).toBeOnTheScreen();
    expect(within(sheet).getByText("2 tracked")).toBeOnTheScreen();
    expect(within(sheet).getByText("Offer")).toBeOnTheScreen();
    expect(screen.getByTestId("tour-target-concerns")).toBeOnTheScreen();
  });

  test("a prep section with nothing on file says so", async () => {
    // Arrange
    await open({ api: { "GET /advisor/students/12": json(EMPTY_RECORD) } });

    // Act
    const sheet = screen.getByTestId("prep-sheet");

    // Assert
    expect(await within(sheet).findByText("First session with Morgan.")).toBeOnTheScreen();
    expect(within(sheet).getByText("Nothing new yet.")).toBeOnTheScreen();
    expect(
      within(sheet).getByText(
        "Morgan has not shared anything on their mind yet. This fills in when they say or type their concerns on My Path.",
      ),
    ).toBeOnTheScreen();
    expect(within(sheet).getByText("No goal on file yet.")).toBeOnTheScreen();
    expect(within(sheet).getByText("No alumni conversations yet.")).toBeOnTheScreen();
    expect(within(sheet).getByText("No applications tracked yet.")).toBeOnTheScreen();
  });

  test("Start huddle on the prep sheet starts one with the next student", async () => {
    // Arrange
    const fetchMock = await open({ api: { "POST /advisor/huddles": json(HUDDLE, 201) } });

    // Act
    await fireEvent.press(within(screen.getByTestId("prep-sheet")).getByRole("button", { name: "Start huddle" }));

    // Assert
    expect(bodiesSent(fetchMock, "POST", "/advisor/huddles")).toEqual([{ userId: 12 }]);
  });

  test("lower Today shows who needs attention, the latest messages, activity and the alumni radar", async () => {
    // Arrange
    await open();

    // Act
    const attention = await screen.findByTestId("needs-attention");

    // Assert
    expect(within(attention).getByText("Diego Ramirez")).toBeOnTheScreen();
    expect(within(attention).getByText("Needs a ticket")).toBeOnTheScreen();
    expect(within(attention).getByTestId("ticket-icon")).toBeOnTheScreen();
    expect(within(attention).queryByText("Alex Park")).toBeNull();
    const latest = screen.getByTestId("latest-messages");
    expect(screen.getByText("2 unread")).toBeOnTheScreen();
    expect(within(latest).getByText("Could we spend part of today on the LBO?")).toBeOnTheScreen();
    expect(within(latest).getByText("Happy to run a drill.")).toBeOnTheScreen();
    const activity = screen.getByTestId("today-activity");
    expect(within(activity).getByText("Uploaded a resume PDF.")).toBeOnTheScreen();
    expect(within(activity).getByText("3 min ago")).toBeOnTheScreen();
    expect(within(activity).getByText("Submitted a profile.")).toBeOnTheScreen();
    expect(within(activity).queryByText("The sixth entry.")).toBeNull();
    const radar = screen.getByTestId("tour-target-radar");
    expect(within(radar).getAllByTestId("radar-card")).toHaveLength(2);
    expect(within(radar).getByText("VP, Goldman")).toBeOnTheScreen();
    expect(within(radar).getByRole("link", { name: "Draft intro to Jules Landry" })).toBeOnTheScreen();
    expect(within(radar).queryByRole("link", { name: "Draft intro to Ada Fontenot" })).toBeNull();
  });

  test("See all under Activity opens the Activity view", async () => {
    // Arrange
    await open();

    // Act
    await fireEvent.press(screen.getByRole("link", { name: "See all activity" }));

    // Assert
    expect(screen).toHaveSearchParams({ view: "activity" });
    expect(await screen.findByText("ACTIVITY.")).toBeOnTheScreen();
  });

  test("Draft intro opens the alumni in Messages", async () => {
    // Arrange
    await open();

    // Act
    await fireEvent.press(screen.getByRole("link", { name: "Draft intro to Jules Landry" }));

    // Assert
    expect(screen).toHavePathname("/advisor/messages");
  });

  test("Open Alumni opens the alumni in Messages", async () => {
    // Arrange
    await open();

    // Act
    await fireEvent.press(screen.getByRole("link", { name: "Open Alumni" }));

    // Assert
    expect(screen).toHavePathname("/advisor/messages");
  });

  test("in a huddle with the next student the prep sheet says Now, with a live timer and no Start huddle", async () => {
    // Arrange
    const now = new Date(2026, 11, 7, 11, 48);

    // Act
    await open({ now, api: { "GET /me/huddle": json(HUDDLE) } });
    const sheet = screen.getByTestId("prep-sheet");
    await within(sheet).findByText("In session now · Prep sheet");

    // Assert
    expect(within(sheet).getByText("NOW: MORGAN THIBODAUX, 11:30 AM")).toBeOnTheScreen();
    expect(within(sheet).getByText("In session")).toBeOnTheScreen();
    expect(within(sheet).getByText("Live 00:18:00")).toBeOnTheScreen();
    expect(within(sheet).queryByRole("button", { name: "Start huddle" })).toBeNull();
    expect(screen.queryByTestId("pill-who")).toBeNull();
    expect(screen.getByText("MORGAN IS WITH YOU RIGHT NOW.")).toBeOnTheScreen();
  });
});
