import { act, fireEvent, screen, waitFor, within } from "@testing-library/react-native";
import { STUDENT, backToRealTimers, bodiesSent, json, mockApi, renderApp } from "../testing/renderApp";
import { openStream } from "../lib/chatStream";
import { countdownDigits, dayLabel, nextMeeting } from "../lib/advisingMeeting";

jest.unmock("../lib/chatApi");
jest.mock("../lib/chatStream", () => ({ openStream: jest.fn() }));

const PORTAL = { id: "morgan", targetRole: "Investment Banking Analyst", matchPercent: 82, adjacentPaths: [], firms: [], courses: [] };
// 9:14:52 on December 7, local time: 2 h 15 min 8 s before an 11:30 meeting.
const MORNING = new Date(2026, 11, 7, 9, 14, 52);
const at = (hour, minute, day = 7) => new Date(2026, 11, day, hour, minute).toISOString();
const meeting = (over = {}) => ({ id: 9, withId: 1, withName: "Bill Hudlow", withCharacter: null, startsAt: at(11, 30), tags: [], ...over });

beforeEach(() => {
  openStream.mockImplementation(() => () => {});
});
afterEach(async () => {
  await backToRealTimers();
});

describe("the next advising meeting pill", () => {
  test("leads the portal with who, when, where and the time left, ticking every second", async () => {
    // Arrange
    jest.useFakeTimers({ now: MORNING });
    mockApi({ "GET /students/morgan": json(PORTAL), "GET /me/appointments": json([meeting()]) });
    await renderApp({ session: STUDENT, url: "/student" });
    const pill = await screen.findByTestId("meeting-pill");

    // Act
    await act(async () => {
      jest.advanceTimersByTime(1000);
    });

    // Assert
    expect(within(pill).getByText("Meet Bill at 11:30 AM")).toBeOnTheScreen();
    expect(within(pill).getByText("today in Goldring-Woldenberg 340")).toBeOnTheScreen();
    expect(within(pill).getByLabelText("Starts in 02:15:07")).toBeOnTheScreen();
    expect(within(pill).getAllByTestId("flip-digit").map((d) => within(d).getByText(/\d/).props.children).join("")).toBe("021507");
    // the advisor has no character: the initials stand in
    expect(within(pill).getByTestId("chat-initials")).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: /^MORNING,\s+MORGAN\.$/ })).toBeOnTheScreen();
  });

  test("a session booked after the page opened shows once My Path is pulled to refresh", async () => {
    // Arrange: nothing booked at first, then the advisor books one
    jest.useFakeTimers({ now: MORNING });
    let booked = [];
    mockApi({ "GET /students/morgan": json(PORTAL), "GET /me/appointments": () => json(booked) });
    await renderApp({ session: STUDENT, url: "/student" });
    await screen.findByText("0 booked · 0 past");
    expect(screen.queryByTestId("meeting-pill")).toBeNull();
    booked = [meeting()];

    // Act
    await act(async () => screen.getByTestId("my-path").props.refreshControl.props.onRefresh());

    // Assert
    expect(await screen.findByTestId("meeting-pill")).toBeOnTheScreen();
  });

  test("on a narrow phone STARTS IN gives way, so the time left never runs under All sessions", async () => {
    // Arrange
    jest.useFakeTimers({ now: MORNING });
    mockApi({ "GET /students/morgan": json(PORTAL), "GET /me/appointments": json([meeting()]) });

    // Act
    await renderApp({ session: STUDENT, url: "/student" });
    await screen.findByTestId("meeting-pill");

    // Assert
    const label = within(screen.getByTestId("pill-time")).getByText("STARTS IN");
    expect(label.props.numberOfLines).toBe(1);
    expect(label.props.adjustsFontSizeToFit).toBe(true);
    expect(label).toHaveStyle({ flexShrink: 1 });
  });

  test("is two rows: who, when and where beside Message, then the time left beside All sessions", async () => {
    // Arrange
    jest.useFakeTimers({ now: MORNING });
    mockApi({ "GET /students/morgan": json(PORTAL), "GET /me/appointments": json([meeting()]) });

    // Act
    await renderApp({ session: STUDENT, url: "/student" });
    await screen.findByTestId("meeting-pill");

    // Assert
    const who = screen.getByTestId("pill-who");
    expect(within(who).getByText("Meet Bill at 11:30 AM")).not.toHaveProp("numberOfLines");
    expect(within(who).getByText("today in Goldring-Woldenberg 340")).not.toHaveProp("numberOfLines");
    expect(within(who).getByRole("button", { name: "Message Bill" })).toHaveStyle({ minHeight: 44, flexShrink: 0 });
    const time = screen.getByTestId("pill-time");
    expect(within(time).getByText("STARTS IN")).toBeOnTheScreen();
    expect(within(time).getAllByTestId("flip-digit")).toHaveLength(6);
    expect(within(time).getByRole("button", { name: "All sessions" })).toHaveStyle({ minHeight: 44, flexShrink: 0 });
  });

  test("All sessions stays on My Path, where Advising sessions is", async () => {
    // Arrange
    jest.useFakeTimers({ now: MORNING });
    mockApi({ "GET /students/morgan": json(PORTAL), "GET /me/appointments": json([meeting()]) });
    await renderApp({ session: STUDENT, url: "/student" });
    const pill = await screen.findByTestId("meeting-pill");

    // Act
    await fireEvent.press(within(pill).getByRole("button", { name: "All sessions" }));

    // Assert
    expect(screen).toHavePathname("/student");
    expect(screen.getByTestId("tour-target-sessions")).toBeOnTheScreen();
    expect(screen.queryByRole("header", { name: "Appointments" })).toBeNull();
  });

  test("Message opens the chat with the advisor's account", async () => {
    // Arrange
    const soon = new Date(Date.now() + 60 * 60 * 1000).toISOString();
    const fetch = mockApi({
      "GET /students/morgan": json(PORTAL),
      "GET /me/appointments": json([meeting({ startsAt: soon })]),
      "GET /chat/conversations": json([]),
      "POST /chat/conversations": json({ id: 1, other: { userId: 1, name: "Bill Hudlow", role: "ADVISOR", subtitle: "Career advisor", character: null }, lastMessage: null, unreadCount: 0, updatedAt: soon }),
      "GET /chat/conversations/1/messages": json([]),
      "POST /chat/conversations/1/read": json(null, 204),
    });
    await renderApp({ session: STUDENT, url: "/student" });
    const pill = await screen.findByTestId("meeting-pill");

    // Act
    await fireEvent.press(await within(pill).findByRole("button", { name: "Message Bill" }));

    // Assert
    await waitFor(() => expect(bodiesSent(fetch, "POST", "/chat/conversations")).toEqual([{ userId: 1 }]));
    expect(await screen.findByText("No messages yet. Say hello below.")).toBeOnTheScreen();
  });

  test("shows Now once the meeting has started, and nothing when none is to come", async () => {
    // Arrange
    jest.useFakeTimers({ now: new Date(2026, 11, 7, 11, 40) });
    mockApi({ "GET /students/morgan": json(PORTAL), "GET /me/appointments": json([meeting()]) });

    // Act
    await renderApp({ session: STUDENT, url: "/student" });

    // Assert
    const pill = await screen.findByTestId("meeting-pill");
    expect(within(within(pill).getByTestId("pill-time")).getByLabelText("Under way now")).toBeOnTheScreen();
    expect(within(pill).getByText("Now")).toBeOnTheScreen();
    expect(within(pill).queryByTestId("flip-digit")).toBeNull();
    expect(nextMeeting([meeting({ startsAt: at(8, 0) })], MORNING.getTime())).toBeNull();
  });

  test("with no meeting booked the portal shows no pill", async () => {
    // Arrange
    mockApi({ "GET /students/morgan": json(PORTAL), "GET /me/appointments": json([]) });

    // Act
    await renderApp({ session: STUDENT, url: "/student" });

    // Assert
    expect(await screen.findByTestId("tour-target-hero")).toBeOnTheScreen();
    expect(screen.queryByTestId("meeting-pill")).toBeNull();
  });

  test("the countdown and day read as on the website", () => {
    // Arrange
    const now = MORNING.getTime();

    // Act / Assert
    expect(countdownDigits(new Date(at(11, 30)), now)).toBe("02:15:08");
    expect(countdownDigits(new Date(at(9, 0)), now)).toBeNull();
    expect(dayLabel(new Date(at(14, 0, 8)), now)).toBe("tomorrow");
    expect(dayLabel(new Date(at(10, 0, 9)), now)).toBe("Wednesday, December 9");
  });
});
