import { fireEvent, screen, waitFor, act } from "@testing-library/react-native";
import { ADVISOR, STUDENT, backToRealTimers, bodiesSent, json, mockApi, renderApp } from "../testing/renderApp";
import { openStream } from "../lib/chatStream";

jest.unmock("../lib/chatApi");
jest.mock("../lib/chatStream", () => ({ openStream: jest.fn() }));

const sarah = { userId: 2, name: "Sarah Kim", role: "ALUMNI", subtitle: "Analyst", character: null };
const msg = (id, body, mine = false) => ({ id, conversationId: 1, senderId: mine ? 1 : 2, mine, body, sentAt: "2026-12-07T15:07:00" });
const summary = (over = {}) => ({ id: 1, other: sarah, lastMessage: msg(3, "See you Thursday"), unreadCount: 1, updatedAt: "2026-12-07T15:07:00", ...over });

let stream;
beforeEach(() => {
  stream = null;
  openStream.mockImplementation((handlers) => {
    stream = handlers;
    return () => {};
  });
});
afterEach(async () => {
  await backToRealTimers();
});

describe("Messages list", () => {
  test("shows each conversation with the last message and an unread dot", async () => {
    // Arrange
    mockApi({
      "GET /chat/conversations": json([summary(), summary({ id: 2, other: { ...sarah, userId: 3, name: "Dana Cole", role: "ADVISOR" }, unreadCount: 0, lastMessage: msg(4, "Booked", true) })]),
      "GET /me/character": json(null, 204),
    });

    // Act
    await renderApp({ session: STUDENT, url: "/student/messages" });

    // Assert
    expect(await screen.findByText("Sarah Kim")).toBeOnTheScreen();
    expect(screen.getByText("See you Thursday")).toBeOnTheScreen();
    expect(screen.getByText("You: Booked")).toBeOnTheScreen();
    expect(screen.getAllByTestId("unread-dot")).toHaveLength(1);
  });

  test("an advisor has the same Messages tab", async () => {
    // Arrange
    mockApi({ "GET /chat/conversations": json([]), "GET /me/character": json(null, 204) });

    // Act
    await renderApp({ session: ADVISOR, url: "/advisor/messages" });

    // Assert
    expect(await screen.findByText("No messages yet. Choose New message to start one.")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "New message" })).toBeOnTheScreen();
  });
});

describe("Thread", () => {
  const routes = (extra = {}) => ({
    "GET /chat/conversations": json([summary()]),
    "GET /chat/conversations/1/messages": json([msg(3, "See you Thursday")]),
    "POST /chat/conversations/1/read": json(null, 204),
    ...extra,
  });

  test("opens from the list, loads the messages and marks the conversation read", async () => {
    // Arrange
    const fetch = mockApi(routes());
    await renderApp({ session: STUDENT, url: "/student/messages" });

    // Act
    await fireEvent.press(await screen.findByRole("button", { name: "Sarah Kim, unread" }));

    // Assert
    expect(await screen.findByText("See you Thursday")).toBeOnTheScreen();
    await waitFor(() => expect(fetch).toHaveBeenCalledWith("http://api.test/chat/conversations/1/read", expect.anything()));
  });

  test("Send is off while the box is empty, and a sent message appears once", async () => {
    // Arrange
    const fetch = mockApi(routes({ "POST /chat/conversations/1/messages": () => json(msg(4, "Thursday works", true), 201) }));
    await renderApp({ session: STUDENT, url: "/messages/1" });
    await screen.findByText("See you Thursday");
    const send = screen.getByRole("button", { name: "Send" });
    expect(send).toBeDisabled();

    // Act
    await fireEvent.changeText(screen.getByLabelText("Message"), "  Thursday works ");
    await fireEvent.press(screen.getByRole("button", { name: "Send" }));

    // Assert
    expect(await screen.findByText("Thursday works")).toBeOnTheScreen();
    expect(bodiesSent(fetch, "POST", "/chat/conversations/1/messages")).toEqual([{ body: "Thursday works" }]);
    await act(async () => stream.onEvent({ event: "message", data: { conversationId: 1, message: msg(4, "Thursday works", true) } }));
    expect(screen.getAllByText("Thursday works")).toHaveLength(1);
  });

  test("a message arriving on the stream appears in the open thread", async () => {
    // Arrange
    mockApi(routes());
    await renderApp({ session: STUDENT, url: "/messages/1" });
    await screen.findByText("See you Thursday");

    // Act
    await act(async () => stream.onEvent({ event: "message", data: { conversationId: 1, message: msg(5, "Bring your resume") } }));

    // Assert
    expect(await screen.findByText("Bring your resume")).toBeOnTheScreen();
  });
});

describe("Message button", () => {
  test("opens the conversation for an alum and goes to its thread", async () => {
    // Arrange
    const fetch = mockApi({
      "GET /me/alumni": json([{ id: 7, name: "Sarah Kim", initials: "SK", school: "Freeman", gradYear: 2019, currentRole: "Associate", city: "New York", status: null }]),
      "GET /chat/conversations": json([]),
      "POST /chat/conversations": json(summary()),
      "GET /chat/conversations/1/messages": json([msg(3, "See you Thursday")]),
      "POST /chat/conversations/1/read": json(null, 204),
    });
    await renderApp({ session: STUDENT, url: "/student-records/alumni" });

    // Act
    await fireEvent.press(await screen.findByRole("button", { name: "Message" }));

    // Assert
    expect(await screen.findByText("See you Thursday")).toBeOnTheScreen();
    expect(bodiesSent(fetch, "POST", "/chat/conversations")).toEqual([{ alumnusId: 7 }]);
  });
});

describe("New message", () => {
  test("searches the contacts and opens a chat with the one chosen", async () => {
    // Arrange
    const fetch = mockApi({
      "GET /chat/conversations": json([]),
      "GET /chat/contacts?q=": json([sarah]),
      "POST /chat/conversations": json(summary()),
      "GET /chat/conversations/1/messages": json([]),
      "POST /chat/conversations/1/read": json(null, 204),
    });
    await renderApp({ session: STUDENT, url: "/messages/new" });

    // Act
    await fireEvent.press(await screen.findByRole("button", { name: "Message Sarah Kim" }));

    // Assert
    await waitFor(() => expect(bodiesSent(fetch, "POST", "/chat/conversations")).toEqual([{ userId: 2 }]));
    expect(await screen.findByText("No messages yet. Say hello below.")).toBeOnTheScreen();
  });
});
