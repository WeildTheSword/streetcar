import { fireEvent, screen, waitFor, act, within } from "@testing-library/react-native";
import { ADVISOR, ALUMNI, STUDENT, backToRealTimers, bodiesSent, json, mockApi, renderApp } from "../testing/renderApp";
import { openStream } from "../lib/chatStream";
import { dayLabel } from "../lib/chatTime";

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

  test("an advisor has the Students and Alumni Messages tab", async () => {
    // Arrange
    mockApi({ "GET /chat/conversations": json([]), "GET /me/character": json(null, 204) });

    // Act
    await renderApp({ session: ADVISOR, url: "/advisor/messages" });

    // Assert
    expect(await screen.findByText("No messages yet. Choose New message to start one.")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "New message" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Students, 0" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Alumni, 0" })).toBeOnTheScreen();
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
    await fireEvent.changeText(screen.getByLabelText("Message Sarah Kim"), "  Thursday works ");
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

describe("Thread screen", () => {
  const michael = { userId: 5, name: "Michael Weild", role: "STUDENT", subtitle: "Finance + CS · Junior", character: null };
  const bill = { userId: 1, name: "Bill Hudlow", role: "ADVISOR", subtitle: "Career advisor", character: null };
  const routes = (other, extra = {}) => ({
    "GET /chat/conversations": json([summary({ other })]),
    "GET /chat/conversations/1/messages": json([msg(3, "See you Thursday")]),
    "POST /chat/conversations/1/read": json(null, 204),
    "GET /me/huddle": json(null, 204),
    "GET /me/character": json(null, 204),
    ...extra,
  });

  test("is pushed without the tab bar, with a way back to Messages, day groups and the composer", async () => {
    // Arrange
    mockApi(routes(sarah));

    // Act
    await renderApp({ session: STUDENT, url: "/messages/1" });

    // Assert
    expect(await screen.findByText("See you Thursday")).toBeOnTheScreen();
    expect(screen.queryAllByTestId("tab-label")).toHaveLength(0);
    expect(screen.getByRole("button", { name: "Back to Messages" })).toBeOnTheScreen();
    expect(screen.getByText(dayLabel("2026-12-07T15:07:00"))).toBeOnTheScreen();
    expect(screen.getByPlaceholderText("Message Sarah Kim")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Send" })).toBeOnTheScreen();
  });

  test("the header does not repeat a role the subtitle already names", async () => {
    // Arrange
    const alex = { userId: 6, name: "Alex Park", role: "STUDENT", subtitle: "Student · Junior", character: null };
    mockApi(routes(alex));

    // Act
    await renderApp({ session: ALUMNI, url: "/messages/1" });

    // Assert
    expect(await screen.findByText("Student · Junior")).toBeOnTheScreen();
  });

  test("Back goes to the Messages tab when the thread was opened on its own", async () => {
    // Arrange
    mockApi(routes(sarah));
    await renderApp({ session: STUDENT, url: "/messages/1" });

    // Act
    await fireEvent.press(await screen.findByRole("button", { name: "Back to Messages" }));

    // Assert
    expect(screen).toHavePathname("/student/messages");
  });

  test("an alum's card heads a thread with an alum", async () => {
    // Arrange
    mockApi(routes(sarah));

    // Act
    await renderApp({ session: STUDENT, url: "/messages/1" });

    // Assert
    const card = await screen.findByTestId("alum-card");
    expect(within(card).getByText("Sarah Kim")).toBeOnTheScreen();
    expect(within(card).getByText("Analyst")).toBeOnTheScreen();
  });

  test("a student gets no actions, in a thread with an alum or with the advisor", async () => {
    // Arrange
    mockApi(routes(bill, { "GET /me/appointments": json([]) }));

    // Act
    await renderApp({ session: STUDENT, url: "/messages/1" });

    // Assert
    await screen.findByText("See you Thursday");
    expect(screen.queryByTestId("thread-actions")).toBeNull();
    expect(screen.queryByRole("button", { name: "View resume" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Start huddle" })).toBeNull();
  });

  test("an advisor with a student gets View resume, Open record and Start huddle in one padded row", async () => {
    // Arrange
    mockApi(routes(michael));

    // Act
    await renderApp({ session: ADVISOR, url: "/messages/1" });

    // Assert
    const row = await screen.findByTestId("thread-actions");
    expect(row).toHaveStyle({ flexDirection: "row", paddingHorizontal: 16 });
    for (const name of ["View resume", "Open record"]) {
      expect(within(row).getByRole("button", { name })).toHaveStyle({ flexShrink: 1, minHeight: 44 });
    }
    expect(await within(row).findByRole("button", { name: "Start huddle" })).toBeOnTheScreen();
  });

  test("View resume opens the student's resume, back to this thread", async () => {
    // Arrange
    mockApi(routes(michael, { "GET /resumes/5": json(null, 404) }));
    await renderApp({ session: ADVISOR, url: "/messages/1" });

    // Act
    await fireEvent.press(await screen.findByRole("button", { name: "View resume" }));

    // Assert
    expect(screen).toHavePathname("/resumes/5");
    expect(screen).toHaveSearchParams({ studentId: "5", from: "1" });
  });

  test("Open record opens the student's record", async () => {
    // Arrange
    mockApi(routes(michael, { "GET /advisor/students/5": json(null, 404) }));
    await renderApp({ session: ADVISOR, url: "/messages/1" });

    // Act
    await fireEvent.press(await screen.findByRole("button", { name: "Open record" }));

    // Assert
    expect(screen).toHavePathname("/advisor-records/student");
    expect(screen).toHaveSearchParams({ id: "5" });
  });

  test("an alum with a student gets View resume only", async () => {
    // Arrange
    mockApi(routes(michael));

    // Act
    await renderApp({ session: ALUMNI, url: "/messages/1" });

    // Assert
    const row = await screen.findByTestId("thread-actions");
    expect(within(row).getByRole("button", { name: "View resume" })).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Open record" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Start huddle" })).toBeNull();
  });

  test("an advisor with an alum gets Start huddle only", async () => {
    // Arrange
    mockApi(routes(sarah));

    // Act
    await renderApp({ session: ADVISOR, url: "/messages/1" });

    // Assert
    const row = await screen.findByTestId("thread-actions");
    expect(await within(row).findByRole("button", { name: "Start huddle" })).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "View resume" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Open record" })).toBeNull();
  });

  test("an advisor with another advisor gets no actions", async () => {
    // Arrange
    mockApi(routes(bill));

    // Act
    await renderApp({ session: ADVISOR, url: "/messages/1" });

    // Assert
    await screen.findByText("See you Thursday");
    expect(screen.queryByTestId("thread-actions")).toBeNull();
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

  test("a person whose subtitle already names their role is not given the role twice", async () => {
    // Arrange
    const alex = { userId: 5, name: "Alex Park", role: "STUDENT", subtitle: "Student · Junior", character: null };
    mockApi({
      "GET /chat/conversations": json([]),
      "GET /chat/contacts?q=": json([alex, sarah]),
    });

    // Act
    await renderApp({ session: ADVISOR, url: "/messages/new" });

    // Assert
    expect(await screen.findByText("Student · Junior")).toBeOnTheScreen();
    expect(screen.getByText("Alum · Analyst")).toBeOnTheScreen();
  });

  test("is a sheet with its title and a close button, and says when no one matches", async () => {
    // Arrange
    mockApi({
      "GET /chat/conversations": json([]),
      "GET /chat/contacts?q=": json([sarah]),
      "GET /chat/contacts?q=zzz": json([]),
    });
    await renderApp({ session: STUDENT, url: "/messages/new" });
    expect(await screen.findByRole("header", { name: "New message" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Close" })).toBeOnTheScreen();

    // Act
    await fireEvent.changeText(screen.getByPlaceholderText("Search people"), "zzz");

    // Assert
    expect(await screen.findByText("No one by that name or school.")).toBeOnTheScreen();
  });
});
