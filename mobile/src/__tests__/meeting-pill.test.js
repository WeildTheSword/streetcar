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
    expect(screen.getByText("Welcome back, Morgan.")).toBeOnTheScreen();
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

    // Act
    await fireEvent.press(await screen.findByRole("button", { name: "Message Bill" }));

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
    expect(within(pill).getByLabelText("Under way now")).toBeOnTheScreen();
    expect(within(pill).queryByTestId("flip-digit")).toBeNull();
    expect(nextMeeting([meeting({ startsAt: at(8, 0) })], MORNING.getTime())).toBeNull();
  });

  test("with no meeting booked the portal shows no pill", async () => {
    // Arrange
    mockApi({ "GET /students/morgan": json(PORTAL), "GET /me/appointments": json([]) });

    // Act
    await renderApp({ session: STUDENT, url: "/student" });

    // Assert
    expect(await screen.findByText("Welcome back, Morgan.")).toBeOnTheScreen();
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
