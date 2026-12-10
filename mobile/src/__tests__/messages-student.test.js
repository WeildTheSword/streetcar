import { fireEvent, screen, waitFor, within } from "@testing-library/react-native";
import { STUDENT, backToRealTimers, bodiesSent, json, mockApi, renderApp } from "../testing/renderApp";
import { openStream } from "../lib/chatStream";
import { clockTime, dayLabel } from "../lib/advisingMeeting";

jest.unmock("../lib/chatApi");
jest.mock("../lib/chatStream", () => ({ openStream: jest.fn() }));

const anna = { userId: 2, name: "Anna Chen", role: "ALUMNI", subtitle: "VP, Investment Banking · Goldman Sachs", character: null };
const david = { userId: 3, name: "David Chen", role: "ALUMNI", subtitle: "JPMorgan M&A", character: null };
const bill = { userId: 1, name: "Bill Hudlow", role: "ADVISOR", subtitle: "Career advisor", character: null };

const msg = (id, conversationId, body, sentAt, mine = false) => ({ id, conversationId, senderId: mine ? 9 : 1, mine, body, sentAt });
const convo = (id, other, body, sentAt, unreadCount = 0) => ({
  id,
  other,
  lastMessage: msg(id * 10, id, body, sentAt),
  unreadCount,
  updatedAt: sentAt,
});

/* the Alumni Center's rows for the two alumni above (GET /me/alumni) */
const ALUMNI = [
  { id: 2, name: "Anna Chen", initials: "AC", school: "Freeman", gradYear: 2022, currentRole: "VP, Investment Banking · Goldman Sachs", city: "New York, NY", status: "reply", statusLabel: "Replied", snippet: null },
  { id: 3, name: "David Chen", initials: "DC", school: "Freeman", gradYear: 2020, currentRole: "JPMorgan M&A", city: "New York, NY", status: "sent", statusLabel: "Sent", snippet: null },
];

/* given oldest first, so the list has to sort them itself */
const CONVERSATIONS = [
  convo(3, david, "Thanks for the modeling tips", "2026-12-05T10:00:00"),
  convo(2, bill, "See you at 11:30", "2026-12-07T09:02:00"),
  convo(1, anna, "Happy to chat Thursday", "2026-12-07T10:00:00", 1),
];

const soon = () => new Date(Date.now() + 60 * 60 * 1000);
const appointment = (startsAt, over = {}) => ({ id: 9, withId: 1, withName: "Bill Hudlow", withCharacter: null, startsAt: startsAt.toISOString(), tags: [], ...over });

const names = () => screen.getAllByTestId("conversation-row").map((row) => row.props.accessibilityLabel);

beforeEach(() => {
  openStream.mockImplementation(() => () => {});
});
afterEach(async () => {
  await backToRealTimers();
});

describe("the student's Messages", () => {
  test("shows MESSAGES. with New, what is new, the three segments and the conversations newest first", async () => {
    // Arrange
    mockApi({ "GET /chat/conversations": json(CONVERSATIONS), "GET /me/character": json(null, 204) });

    // Act
    await renderApp({ session: STUDENT, url: "/student/messages" });

    // Assert
    expect(await screen.findByRole("header", { name: "MESSAGES." })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "New message" })).toBeOnTheScreen();
    expect(screen.getByText("One new reply, from Anna.")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "All, unread" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Alumni, 2, unread" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Advisors, 1" })).toBeOnTheScreen();
    expect(screen.getByPlaceholderText("Search conversations")).toBeOnTheScreen();
    expect(screen.getByText("Conversations")).toBeOnTheScreen();
    expect(names()).toEqual(["Anna Chen, unread", "Bill Hudlow", "David Chen"]);
  });

  test("the advisor's conversation carries the ADVISOR tag and the others none", async () => {
    // Arrange
    mockApi({ "GET /chat/conversations": json(CONVERSATIONS), "GET /me/character": json(null, 204) });

    // Act
    await renderApp({ session: STUDENT, url: "/student/messages" });

    // Assert
    const rows = await screen.findAllByTestId("conversation-row");
    expect(screen.getAllByTestId("role-tag")).toHaveLength(1);
    expect(within(rows[1]).getByTestId("role-tag")).toHaveTextContent("Advisor");
    expect(within(rows[1]).getByText("Career advisor")).toBeOnTheScreen();
  });

  test("search keeps only the conversations that match", async () => {
    // Arrange
    mockApi({ "GET /chat/conversations": json(CONVERSATIONS), "GET /me/character": json(null, 204) });
    await renderApp({ session: STUDENT, url: "/student/messages" });
    await screen.findAllByTestId("conversation-row");

    // Act
    await fireEvent.changeText(screen.getByPlaceholderText("Search conversations"), "jpmorgan");

    // Assert
    expect(names()).toEqual(["David Chen"]);
  });

  test("choosing Alumni opens the Alumni Center and puts the filter in the URL", async () => {
    // Arrange
    mockApi({ "GET /chat/conversations": json(CONVERSATIONS), "GET /me/character": json(null, 204), "GET /me/alumni": json(ALUMNI) });
    await renderApp({ session: STUDENT, url: "/student/messages" });
    await screen.findAllByTestId("conversation-row");

    // Act
    await fireEvent.press(screen.getByRole("button", { name: "Alumni, 2, unread" }));

    // Assert
    expect(await screen.findByRole("header", { name: "Alumni Center" })).toBeOnTheScreen();
    expect(screen).toHaveSearchParams({ filter: "alumni" });
  });

  test("opened with filter=alumni, it shows the Alumni Center with the alumni threads first", async () => {
    // Arrange
    mockApi({ "GET /chat/conversations": json(CONVERSATIONS), "GET /me/character": json(null, 204), "GET /me/alumni": json(ALUMNI) });

    // Act
    await renderApp({ session: STUDENT, url: "/student/messages?filter=alumni" });

    // Assert
    const yours = await screen.findByTestId("alumni-section-conversations");
    expect(within(yours).getByText("Anna Chen '22")).toBeOnTheScreen();
    expect(within(yours).getByText("David Chen '20")).toBeOnTheScreen();
    expect(screen.queryByRole("header", { name: "MESSAGES." })).toBeNull();
    expect(screen.queryByTestId("conversation-row")).toBeNull();
    expect(screen.getByRole("button", { name: "Alumni, 2, unread" })).toBeSelected();
  });

  test("a conversation opens its thread", async () => {
    // Arrange
    mockApi({
      "GET /chat/conversations": json(CONVERSATIONS),
      "GET /me/character": json(null, 204),
      "GET /chat/conversations/3/messages": json([msg(30, 3, "Thanks for the modeling tips", "2026-12-05T10:00:00", true)]),
      "POST /chat/conversations/3/read": json(null, 204),
    });
    await renderApp({ session: STUDENT, url: "/student/messages" });

    // Act
    await fireEvent.press(await screen.findByRole("button", { name: "David Chen" }));

    // Assert
    expect(screen).toHavePathname("/messages/3");
    expect(await screen.findByText("Thanks for the modeling tips")).toBeOnTheScreen();
  });

  test("New opens the New message sheet", async () => {
    // Arrange
    mockApi({ "GET /chat/conversations": json(CONVERSATIONS), "GET /me/character": json(null, 204), "GET /chat/contacts?q=": json([]) });
    await renderApp({ session: STUDENT, url: "/student/messages" });

    // Act
    await fireEvent.press(await screen.findByRole("button", { name: "New message" }));

    // Assert
    expect(screen).toHavePathname("/messages/new");
    expect(await screen.findByText("Search by name or school, then choose who to write to.")).toBeOnTheScreen();
  });
});

describe("the student's Advisors", () => {
  test("shows the advisor's card, the next session and the conversation, with no Message while one exists", async () => {
    // Arrange
    const start = soon();
    mockApi({
      "GET /chat/conversations": json(CONVERSATIONS),
      "GET /me/character": json(null, 204),
      "GET /me/appointments": json([appointment(start)]),
    });

    // Act
    await renderApp({ session: STUDENT, url: "/student/messages?filter=advisors" });

    // Assert
    const card = await screen.findByTestId("advisor-card");
    expect(within(card).getByText("Your advisor")).toBeOnTheScreen();
    expect(within(card).getByText("BILL HUDLOW.")).toBeOnTheScreen();
    expect(within(card).getByText("Career advisor")).toBeOnTheScreen();
    expect(await within(card).findByText(`Next session: ${dayLabel(start)} at ${clockTime(start)}`)).toBeOnTheScreen();
    expect(within(card).queryByRole("button", { name: "Message" })).toBeNull();
    expect(screen.getByText("Bill Hudlow, your advisor.")).toBeOnTheScreen();
    expect(names()).toEqual(["Bill Hudlow"]);
  });

  test("Advising sessions on My Path goes to the sessions on My Path", async () => {
    // Arrange
    mockApi({
      "GET /chat/conversations": json(CONVERSATIONS),
      "GET /me/character": json(null, 204),
      "GET /me/appointments": json([]),
    });
    await renderApp({ session: STUDENT, url: "/student/messages?filter=advisors" });

    // Act
    await fireEvent.press(await screen.findByRole("button", { name: "Advising sessions on My Path" }));

    // Assert
    expect(screen).toHavePathname("/student");
    expect(screen).toHaveSearchParams({ section: "sessions" });
  });

  test("with nothing booked it says so", async () => {
    // Arrange
    mockApi({
      "GET /chat/conversations": json(CONVERSATIONS),
      "GET /me/character": json(null, 204),
      "GET /me/appointments": json([]),
    });

    // Act
    await renderApp({ session: STUDENT, url: "/student/messages?filter=advisors" });

    // Assert
    expect(await screen.findByText("No session booked yet.")).toBeOnTheScreen();
  });

  test("the advisor of a booked session shows with Message before any conversation, and Message opens one", async () => {
    // Arrange
    const fetch = mockApi({
      "GET /chat/conversations": json([]),
      "GET /me/character": json(null, 204),
      "GET /me/appointments": json([appointment(soon())]),
      "POST /chat/conversations": json(convo(7, bill, "Hello", "2026-12-07T09:02:00")),
      "GET /chat/conversations/7/messages": json([]),
      "POST /chat/conversations/7/read": json(null, 204),
    });
    await renderApp({ session: STUDENT, url: "/student/messages?filter=advisors" });
    const card = await screen.findByTestId("advisor-card");
    expect(within(card).getByText("Advisor")).toBeOnTheScreen();

    // Act
    await fireEvent.press(within(card).getByRole("button", { name: "Message" }));

    // Assert
    await waitFor(() => expect(bodiesSent(fetch, "POST", "/chat/conversations")).toEqual([{ userId: 1 }]));
    expect(await screen.findByText("No messages yet. Say hello below.")).toBeOnTheScreen();
    expect(screen).toHavePathname("/messages/7");
  });

  test("when Message cannot open the chat it says so", async () => {
    // Arrange
    mockApi({
      "GET /chat/conversations": json([]),
      "GET /me/character": json(null, 204),
      "GET /me/appointments": json([appointment(soon())]),
      "POST /chat/conversations": json({ message: "No." }, 500),
    });
    await renderApp({ session: STUDENT, url: "/student/messages?filter=advisors" });

    // Act
    await fireEvent.press(await screen.findByRole("button", { name: "Message" }));

    // Assert
    expect(await screen.findByText("Could not open the chat.")).toBeOnTheScreen();
  });
});
