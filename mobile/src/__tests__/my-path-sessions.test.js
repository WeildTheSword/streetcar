import { fireEvent, screen, waitFor, within } from "@testing-library/react-native";
import { ScrollView } from "react-native";
import { STUDENT, backToRealTimers, bodiesSent, json, mockApi, renderApp } from "../testing/renderApp";

jest.unmock("../lib/chatApi");

/* the student's portal, with the sections My Path no longer shows */
const PORTAL = {
  id: "morgan",
  targetRole: "Investment Banking Analyst",
  matchPercent: 82,
  adjacentPaths: [],
  weeklyActions: [],
  firms: [{ name: "Evercore", mark: "EV", subtitle: "New York", favorite: true }],
  courses: [{ code: "FINE 3010", title: "Corporate Finance", why: "Core to the role.", instructor: "Dr. Roux", meeting: "MW 10:00", fit: "A+", credits: 3 }],
  conversations: [
    { initials: "SK", name: "Sarah Kim", role: "Associate, Evercore", snippet: "Happy to chat.", status: "reply", statusLabel: "Replied", meta: "Freeman '19", time: "2h", unread: true },
  ],
};
// 9:14 on December 7, local time
const MORNING = new Date(2026, 11, 7, 9, 14, 52);
const at = (month, day, hour, minute) => new Date(2026, month, day, hour, minute).toISOString();
const UPCOMING = { id: 9, withId: 1, withName: "Bill Hudlow", withCharacter: null, startsAt: at(11, 7, 11, 30), tags: ["Goldman Round 2", "LBO walk-through"] };
const PAST = [
  { id: 2, withId: 1, withName: "Bill Hudlow", withCharacter: null, startsAt: at(9, 2, 10, 0), tags: [] },
  { id: 3, withId: 1, withName: "Bill Hudlow", withCharacter: null, startsAt: at(10, 12, 11, 30), tags: ["Resume review", "IB timeline"] },
];
const ALUMNI = [
  { id: 41, name: "Ana Chen", gradYear: 2022, currentRole: "Associate · Evercore", character: null },
  { id: 42, name: "Ravi Shah", gradYear: 2020, currentRole: "Analyst · Stifel", character: null },
  { id: 43, name: "Jo Park", gradYear: null, currentRole: null, character: null },
  { id: 44, name: "Lee Moss", gradYear: 2019, currentRole: "VP · Lazard", character: null },
];

/** Every testID in the rendered tree, in reading order. */
function testIDs(node = screen.toJSON(), found = []) {
  if (Array.isArray(node)) node.forEach((child) => testIDs(child, found));
  else if (node && typeof node === "object") {
    if (node.props?.testID) found.push(node.props.testID);
    (node.children ?? []).forEach((child) => testIDs(child, found));
  }
  return found;
}

/** Lays out the Advising sessions section `y` pt down the page, as the phone would. */
const layOutSessions = (y) =>
  fireEvent(screen.getByTestId("sessions-place"), "layout", { nativeEvent: { layout: { x: 0, y, width: 358, height: 640 } } });

/** The page's scrollTo, with no calls yet: the test renderer's ScrollView shares one mock across tests. */
function spyOnScroll() {
  const scrollTo = jest.spyOn(ScrollView.prototype, "scrollTo");
  scrollTo.mockClear();
  return scrollTo;
}

afterEach(async () => {
  await backToRealTimers();
});

describe("Advising sessions on My Path", () => {
  test("stacks Upcoming over Past, each session with its tags, and Message Bill under the upcoming ones", async () => {
    // Arrange
    jest.useFakeTimers({ now: MORNING });
    mockApi({
      "GET /students/morgan": json(PORTAL),
      "GET /me/appointments": json([...PAST, UPCOMING]),
      "GET /chat/conversations": json([]),
      "GET /me/alumni": json([]),
    });

    // Act
    await renderApp({ session: STUDENT, url: "/student" });
    const sessions = await screen.findByTestId("tour-target-sessions");

    // Assert
    expect(within(sessions).getByText("Advising sessions")).toBeOnTheScreen();
    expect(within(sessions).getByRole("header", { name: "SESSIONS WITH BILL." })).toBeOnTheScreen();
    expect(await within(sessions).findByText("1 booked · 2 past")).toBeOnTheScreen();
    const upcoming = within(sessions).getByTestId("sessions-upcoming");
    expect(within(upcoming).getByText("Upcoming")).toBeOnTheScreen();
    expect(within(upcoming).getByText("1 booked")).toBeOnTheScreen();
    expect(within(upcoming).getByText("Bill Hudlow")).toBeOnTheScreen();
    expect(within(upcoming).getByText("Today, Dec 7, 11:30 AM · Goldring-Woldenberg 340")).toBeOnTheScreen();
    expect(within(upcoming).getByText("Goldman Round 2")).toBeOnTheScreen();
    expect(within(upcoming).getByText("LBO walk-through")).toBeOnTheScreen();
    expect(within(upcoming).getByRole("button", { name: "Message Bill" })).toHaveStyle({ minHeight: 44 });
    const past = within(sessions).getByTestId("sessions-past");
    expect(within(past).getByText("Past")).toBeOnTheScreen();
    expect(within(past).getByText("2 sessions")).toBeOnTheScreen();
    const stamps = within(past).getAllByText(/, 2026, /).map((node) => node.props.children);
    expect(stamps).toEqual(["Nov 12, 2026, 11:30 AM", "Oct 2, 2026, 10:00 AM"]);
    expect(within(past).getByText("Resume review")).toBeOnTheScreen();
    const seen = testIDs();
    expect(seen.indexOf("sessions-upcoming")).toBeLessThan(seen.indexOf("sessions-past"));
  });

  test("says so when nothing is booked and there are no past sessions, with no advisor to message", async () => {
    // Arrange
    mockApi({
      "GET /students/morgan": json(PORTAL),
      "GET /me/appointments": json([]),
      "GET /chat/conversations": json([]),
      "GET /me/alumni": json([]),
    });

    // Act
    await renderApp({ session: STUDENT, url: "/student" });
    const sessions = await screen.findByTestId("tour-target-sessions");

    // Assert
    expect(await within(sessions).findByText("Nothing booked. Your advisor schedules sessions from their console.")).toBeOnTheScreen();
    expect(within(sessions).getByText("No past sessions yet.")).toBeOnTheScreen();
    expect(within(sessions).getByRole("header", { name: "SESSIONS WITH YOUR ADVISOR." })).toBeOnTheScreen();
    expect(within(sessions).getByText("0 booked · 0 past")).toBeOnTheScreen();
    expect(within(sessions).queryByRole("button", { name: /^Message/ })).toBeNull();
  });

  test("with no sessions, the advisor of a conversation is the one to message", async () => {
    // Arrange
    mockApi({
      "GET /students/morgan": json(PORTAL),
      "GET /me/appointments": json([]),
      "GET /chat/conversations": json([
        { id: 5, other: { userId: 1, name: "Bill Hudlow", role: "ADVISOR", subtitle: "Career advisor", character: null }, lastMessage: null, unreadCount: 0, updatedAt: null },
      ]),
      "GET /me/alumni": json([]),
    });

    // Act
    await renderApp({ session: STUDENT, url: "/student" });
    const sessions = await screen.findByTestId("tour-target-sessions");

    // Assert
    expect(await within(sessions).findByRole("button", { name: "Message Bill" })).toBeOnTheScreen();
    expect(within(sessions).getByRole("header", { name: "SESSIONS WITH BILL." })).toBeOnTheScreen();
  });

  test("Message Bill opens the chat with the advisor's account", async () => {
    // Arrange
    const soon = new Date(Date.now() + 60 * 60 * 1000).toISOString();
    const fetch = mockApi({
      "GET /students/morgan": json(PORTAL),
      "GET /me/appointments": json([{ ...UPCOMING, startsAt: soon }]),
      "GET /me/alumni": json([]),
      "GET /chat/conversations": json([]),
      "POST /chat/conversations": json({ id: 1, other: { userId: 1, name: "Bill Hudlow", role: "ADVISOR", subtitle: "Career advisor", character: null }, lastMessage: null, unreadCount: 0, updatedAt: soon }),
      "GET /chat/conversations/1/messages": json([]),
      "POST /chat/conversations/1/read": json(null, 204),
    });
    await renderApp({ session: STUDENT, url: "/student" });
    const upcoming = await screen.findByTestId("sessions-upcoming");

    // Act
    await fireEvent.press(await within(upcoming).findByRole("button", { name: "Message Bill" }));

    // Assert
    await waitFor(() => expect(bodiesSent(fetch, "POST", "/chat/conversations")).toEqual([{ userId: 1 }]));
    expect(await screen.findByText("No messages yet. Say hello below.")).toBeOnTheScreen();
  });

  test("a failed load says so in the section", async () => {
    // Arrange
    mockApi({
      "GET /students/morgan": json(PORTAL),
      "GET /me/appointments": json({ message: "Unable to load your appointments." }, 500),
      "GET /chat/conversations": json([]),
      "GET /me/alumni": json([]),
    });

    // Act
    await renderApp({ session: STUDENT, url: "/student" });
    const sessions = await screen.findByTestId("tour-target-sessions");

    // Assert
    expect(await within(sessions).findByText("Unable to load your appointments.")).toBeOnTheScreen();
    expect(within(sessions).queryByTestId("sessions-upcoming")).toBeNull();
  });
});

describe("scrolling to Advising sessions", () => {
  test("/student?section=sessions scrolls the page so the section is at the top", async () => {
    // Arrange
    const scrollTo = spyOnScroll();
    mockApi({
      "GET /students/morgan": json(PORTAL),
      "GET /me/appointments": json([]),
      "GET /chat/conversations": json([]),
      "GET /me/alumni": json([]),
    });
    await renderApp({ session: STUDENT, url: "/student?section=sessions" });
    await screen.findByTestId("tour-target-sessions");

    // Act
    await layOutSessions(1240);

    // Assert
    await waitFor(() => expect(scrollTo).toHaveBeenCalledWith(expect.objectContaining({ y: 1240 })));
  });

  test("All sessions on the meeting pill scrolls down to the section, and nothing scrolls before it is pressed", async () => {
    // Arrange
    jest.useFakeTimers({ now: MORNING });
    const scrollTo = spyOnScroll();
    mockApi({
      "GET /students/morgan": json(PORTAL),
      "GET /me/appointments": json([UPCOMING]),
      "GET /chat/conversations": json([]),
      "GET /me/alumni": json([]),
    });
    await renderApp({ session: STUDENT, url: "/student" });
    const pill = await screen.findByTestId("meeting-pill");
    await layOutSessions(980);
    expect(scrollTo).not.toHaveBeenCalled();

    // Act
    await fireEvent.press(within(pill).getByRole("button", { name: "All sessions" }));

    // Assert
    await waitFor(() => expect(scrollTo).toHaveBeenCalledWith(expect.objectContaining({ y: 980 })));
    expect(screen).toHavePathname("/student");
  });
});

describe("the foot of My Path", () => {
  test("the Alumni Center band shows its line and three alumni faces, and opens the Alumni Center", async () => {
    // Arrange
    mockApi({
      "GET /students/morgan": json(PORTAL),
      "GET /me/appointments": json([]),
      "GET /chat/conversations": json([]),
      "GET /me/alumni": json(ALUMNI),
    });
    await renderApp({ session: STUDENT, url: "/student" });
    const teaser = await screen.findByTestId("alumni-teaser");

    // Assert
    expect(within(teaser).getByRole("header", { name: "Alumni Center" })).toBeOnTheScreen();
    expect(within(teaser).getByText("Meet the Tulane grads already doing the job you want.")).toBeOnTheScreen();
    expect(await within(teaser).findAllByTestId("alumni-face")).toHaveLength(3);
    expect(within(teaser).getByLabelText("Ana Chen")).toBeOnTheScreen();
    expect(within(teaser).getByText("Ana Chen '22")).toBeOnTheScreen();
    expect(within(teaser).getByText("Associate · Evercore")).toBeOnTheScreen();
    expect(within(teaser).getByText("Jo Park")).toBeOnTheScreen();
    expect(within(teaser).queryByText(/Lee Moss/)).toBeNull();
    const open = within(teaser).getByRole("button", { name: "Open the Alumni Center" });
    expect(open).toHaveStyle({ minHeight: 44 });

    // Act
    await fireEvent.press(open);

    // Assert
    await waitFor(() => expect(screen).toHavePathname("/student/messages"));
    expect(screen).toHaveSearchParams({ filter: "alumni" });
  });

  test("the band shows without faces when the alumni cannot be read", async () => {
    // Arrange
    mockApi({
      "GET /students/morgan": json(PORTAL),
      "GET /me/appointments": json([]),
      "GET /chat/conversations": json([]),
      "GET /me/alumni": json({ message: "No" }, 500),
    });

    // Act
    await renderApp({ session: STUDENT, url: "/student" });
    const teaser = await screen.findByTestId("alumni-teaser");

    // Assert
    expect(within(teaser).getByRole("button", { name: "Open the Alumni Center" })).toBeOnTheScreen();
    expect(within(teaser).queryByTestId("alumni-face")).toBeNull();
  });

  test("the footer line closes the page, after Advising sessions and the Alumni Center", async () => {
    // Arrange
    mockApi({
      "GET /students/morgan": json(PORTAL),
      "GET /me/appointments": json([]),
      "GET /chat/conversations": json([]),
      "GET /me/alumni": json([]),
    });

    // Act
    await renderApp({ session: STUDENT, url: "/student" });
    const footer = await screen.findByTestId("path-footer");

    // Assert
    expect(within(footer).getByText("Tulane pilot · FERPA opt-in · v0.4")).toBeOnTheScreen();
    const seen = testIDs();
    const order = ["people-section", "tour-target-sessions", "alumni-teaser", "path-footer"].map((id) => seen.indexOf(id));
    expect(order.every((place) => place >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });

  test("My Path no longer shows Top firms, the old alumni conversations, More or Recommended courses", async () => {
    // Arrange
    const fetch = mockApi({
      "GET /students/morgan": json(PORTAL),
      "GET /me/appointments": json([]),
      "GET /chat/conversations": json([]),
      "GET /me/alumni": json([]),
    });

    // Act
    await renderApp({ session: STUDENT, url: "/student" });
    await screen.findByTestId("path-footer");

    // Assert
    for (const gone of ["My top firms", "Alumni conversations", "More", "Recommended courses", "FINE 3010 · Corporate Finance", "Replied"]) {
      expect(screen.queryByText(gone)).toBeNull();
    }
    expect(fetch.mock.calls.some(([url]) => url.endsWith("/me/summary"))).toBe(false);
  });
});
