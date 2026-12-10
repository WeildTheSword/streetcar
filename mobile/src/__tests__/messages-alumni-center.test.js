import { fireEvent, screen, waitFor, within } from "@testing-library/react-native";
import { ADVISOR, STUDENT, backToRealTimers, bodiesSent, json, mockApi, renderApp } from "../testing/renderApp";
import { openStream } from "../lib/chatStream";

jest.unmock("../lib/chatApi");
jest.mock("../lib/chatStream", () => ({ openStream: jest.fn() }));

const ANNA = {
  id: 4, name: "Anna Chen", initials: "AC", school: "Freeman", gradYear: 2022,
  currentRole: "VP, Investment Banking · Goldman Sachs", city: "New York, NY",
  status: "reply", statusLabel: "Replied", snippet: "Happy to chat. Thursday works.",
};
const RAHUL = {
  id: 5, name: "Rahul Patel", initials: "RP", school: "SSE", gradYear: 2023,
  currentRole: "SWE-III · Anthropic", city: "San Francisco, CA",
  status: null, statusLabel: null, snippet: null,
};
const JAMES = {
  id: 6, name: "James Whitfield", initials: "JW", school: "Freeman", gradYear: 2022,
  currentRole: "Senior Manager · KPMG M&A", city: "Chicago, IL",
  status: null, statusLabel: null, snippet: null,
};
const annaPerson = { userId: 4, name: "Anna Chen", role: "ALUMNI", subtitle: "Goldman Sachs", character: null };
const ada = { userId: 2, name: "Ada Lovelace", role: "STUDENT", subtitle: "Freeman '27", character: null };
const ben = { userId: 3, name: "Ben Ortiz", role: "ADVISOR", subtitle: "Advisor", character: null };
const annaThread = {
  id: 21,
  other: annaPerson,
  lastMessage: { id: 9, conversationId: 21, mine: false, body: "Happy to chat. Thursday 3pm ET works.", sentAt: "2026-12-07T15:00:00Z" },
  unreadCount: 1,
  updatedAt: "2026-12-07T15:00:00Z",
};

const section = (key) => screen.findByTestId(`alumni-section-${key}`);

beforeEach(() => {
  openStream.mockImplementation(() => () => {});
});
afterEach(async () => {
  await backToRealTimers();
});

describe("the student's Alumni Center", () => {
  const routes = (extra = {}) => ({
    "GET /chat/conversations": json([annaThread]),
    "GET /me/character": json(null, 204),
    "GET /me/alumni": json([ANNA, RAHUL, JAMES]),
    ...extra,
  });

  test("fills the Alumni segment: search, Your alumni conversations, then New to you", async () => {
    // Arrange
    mockApi(routes());

    // Act
    await renderApp({ session: STUDENT, url: "/student/messages?filter=alumni" });

    // Assert
    expect(await screen.findByRole("header", { name: "Alumni Center" })).toBeOnTheScreen();
    expect(screen.getByText(/Meet the Tulane grads already doing/)).toBeOnTheScreen();
    expect(screen.getByPlaceholderText("Search by firm, role or city")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Find an alum" })).toBeOnTheScreen();
    expect(screen.queryByPlaceholderText("Search conversations")).toBeNull();
    const yours = await section("conversations");
    const fresh = await section("new");
    expect(within(yours).getByText("Your alumni conversations")).toBeOnTheScreen();
    expect(within(yours).getByText("Anna Chen '22")).toBeOnTheScreen();
    expect(within(yours).getByText("VP, Investment Banking · Goldman Sachs · Freeman · New York, NY")).toBeOnTheScreen();
    expect(within(yours).getByText("Replied")).toBeOnTheScreen();
    expect(within(yours).getByText("Happy to chat. Thursday 3pm ET works.")).toBeOnTheScreen();
    expect(within(yours).getByLabelText("1 unread")).toBeOnTheScreen();
    expect(within(yours).getByText("1 conversation · 1 new")).toBeOnTheScreen();
    expect(within(fresh).getByText("New to you")).toBeOnTheScreen();
    expect(within(fresh).getByText("Rahul Patel '23")).toBeOnTheScreen();
    expect(within(fresh).getByText("2 alumni you have not written to")).toBeOnTheScreen();
    const order = screen.getAllByTestId(/^alumni-section-/).map((node) => node.props.testID);
    expect(order).toEqual(["alumni-section-conversations", "alumni-section-new"]);
    expect(screen.queryByRole("button", { name: "Reach out" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Introduce a student" })).toBeNull();
    expect(screen.getAllByRole("button", { name: "Message" })).toHaveLength(3);
  });

  test("every Message button is a 44 pt touch target", async () => {
    // Arrange
    mockApi(routes());

    // Act
    await renderApp({ session: STUDENT, url: "/student/messages?filter=alumni" });

    // Assert
    await section("new");
    for (const button of screen.getAllByRole("button", { name: "Message" })) {
      expect(button).toHaveStyle({ minHeight: 44 });
    }
    expect(screen.getByRole("button", { name: "Find an alum" })).toHaveStyle({ minHeight: 44 });
  });

  test("Message opens or creates the thread with that alum and shows it", async () => {
    // Arrange
    const rahulThread = { ...annaThread, id: 33, other: { ...annaPerson, userId: 5, name: "Rahul Patel" }, lastMessage: null, unreadCount: 0 };
    const fetch = mockApi(
      routes({
        "POST /chat/conversations": json(rahulThread),
        "GET /chat/conversations/33/messages": json([]),
        "POST /chat/conversations/33/read": json(null, 204),
      }),
    );
    await renderApp({ session: STUDENT, url: "/student/messages?filter=alumni" });
    const fresh = await section("new");

    // Act
    await fireEvent.press(within(fresh).getAllByRole("button", { name: "Message" })[0]);

    // Assert
    await waitFor(() => expect(screen).toHavePathname("/messages/33"));
    expect(bodiesSent(fetch, "POST", "/chat/conversations")).toEqual([{ alumnusId: 5 }]);
  });

  test("searching by firm, role or city narrows the rows", async () => {
    // Arrange
    mockApi(routes());
    await renderApp({ session: STUDENT, url: "/student/messages?filter=alumni" });
    await screen.findByText("Rahul Patel '23");

    // Act
    await fireEvent.changeText(screen.getByPlaceholderText("Search by firm, role or city"), "KPMG");

    // Assert
    expect(screen.getByText("James Whitfield '22")).toBeOnTheScreen();
    expect(screen.queryByText("Rahul Patel '23")).toBeNull();
    expect(screen.queryByText("Anna Chen '22")).toBeNull();
  });

  test("a search that finds no one says so", async () => {
    // Arrange
    mockApi(routes());
    await renderApp({ session: STUDENT, url: "/student/messages?filter=alumni" });
    await screen.findByText("Rahul Patel '23");

    // Act
    await fireEvent.changeText(screen.getByPlaceholderText("Search by firm, role or city"), "zzz");

    // Assert
    expect(screen.getByText("No alumni match that search.")).toBeOnTheScreen();
  });
});

describe("the advisor's Alumni Center", () => {
  const ENTRIES = [
    { id: 4, name: "Anna Chen", initials: "AC", email: "anna@tulane.edu", school: "Freeman", gradYear: 2022,
      currentRole: "VP, Investment Banking · Goldman Sachs", city: "New York, NY", studentCount: 2, character: null },
    { id: 6, name: "James Whitfield", initials: "JW", email: "james@tulane.edu", school: "Freeman", gradYear: 2022,
      currentRole: "Senior Manager · KPMG M&A", city: "Chicago, IL", studentCount: 0, character: null },
  ];
  const RADAR = [
    { initials: "AC", name: "Anna Chen '22", school: "Freeman", newRole: "VP, Investment Banking · Goldman Sachs",
      city: "New York, NY", matches: 2, matchLabel: "2 students", character: null },
    { initials: "JW", name: "James Whitfield '22", school: "Freeman", newRole: "Senior Manager · KPMG M&A",
      city: "Chicago, IL", matches: 0, matchLabel: "0 matches", character: null },
  ];
  const routes = (extra = {}) => ({
    "GET /chat/conversations": json([annaThread]),
    "GET /me/character": json(null, 204),
    "GET /advisor/alumni": json(ENTRIES),
    "GET /advisors/bill/dashboard": json({ alumniRadar: RADAR }),
    ...extra,
  });

  test("adds Recent role changes and every alum with who is talking to them", async () => {
    // Arrange
    mockApi(routes());

    // Act
    await renderApp({ session: ADVISOR, url: "/advisor/messages?filter=alumni" });

    // Assert
    expect(await screen.findByRole("header", { name: "Alumni Center" })).toBeOnTheScreen();
    expect(screen.getByText(/Tulane grads already doing/)).toBeOnTheScreen();
    const changes = await section("changes");
    expect(within(changes).getByText("Recent role changes")).toBeOnTheScreen();
    expect(within(changes).getByText("Anna Chen '22")).toBeOnTheScreen();
    expect(within(changes).getByText("Now VP, Investment Banking · Goldman Sachs")).toBeOnTheScreen();
    expect(within(changes).getByText("Matches 2 students")).toBeOnTheScreen();
    expect(within(changes).queryByText("James Whitfield '22")).toBeNull();
    const all = await section("all");
    expect(within(all).getByText("2 alumni · 2 students talking to them")).toBeOnTheScreen();
    expect(within(all).getByText("Students talking to them: 2")).toBeOnTheScreen();
    expect(within(all).getByText("No students talking to them yet")).toBeOnTheScreen();
    expect(within(all).getAllByRole("button", { name: "Introduce a student" })).toHaveLength(2);
    expect(within(all).getAllByRole("button", { name: "Message" })).toHaveLength(2);
    for (const button of screen.getAllByRole("button", { name: "Introduce a student" })) {
      expect(button).toHaveStyle({ minHeight: 44 });
    }
  });

  test("the advisor's conversations come first, and New to you is the student's alone", async () => {
    // Arrange
    mockApi(routes());

    // Act
    await renderApp({ session: ADVISOR, url: "/advisor/messages?filter=alumni" });

    // Assert
    await section("all");
    const order = screen.getAllByTestId(/^alumni-section-/).map((node) => node.props.testID);
    expect(order).toEqual(["alumni-section-conversations", "alumni-section-changes", "alumni-section-all"]);
  });

  test("Introduce a student sends the intro line to the alum and shows that thread", async () => {
    // Arrange
    const sent = { id: 50, conversationId: 21, senderId: 9, mine: true, body: "I would like to introduce Ada Lovelace.", sentAt: "2026-12-07T16:00:00Z" };
    const fetch = mockApi(
      routes({
        "GET /chat/contacts?q=": json([ada, ben]),
        "POST /chat/conversations": json(annaThread),
        "POST /chat/conversations/21/messages": json(sent, 201),
        "GET /chat/conversations/21/messages": json([sent]),
        "POST /chat/conversations/21/read": json(null, 204),
      }),
    );
    await renderApp({ session: ADVISOR, url: "/advisor/messages?filter=alumni" });
    const all = await section("all");

    // Act
    await fireEvent.press(within(all).getAllByRole("button", { name: "Introduce a student" })[0]);
    expect(await screen.findByText("Choose the student to introduce. Only their name is shared.")).toBeOnTheScreen();
    expect(screen.getByText("To Anna Chen")).toBeOnTheScreen();
    await fireEvent.press(await screen.findByRole("button", { name: "Introduce Ada Lovelace" }));
    expect(screen.queryByRole("button", { name: "Introduce Ben Ortiz" })).toBeNull();
    expect(screen.getByText("I would like to introduce Ada Lovelace.")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Send introduction" }));

    // Assert
    await waitFor(() => expect(screen).toHavePathname("/messages/21"));
    expect(bodiesSent(fetch, "POST", "/chat/conversations")).toEqual([{ alumnusId: 4 }]);
    expect(bodiesSent(fetch, "POST", "/chat/conversations/21/messages")).toEqual([{ body: "I would like to introduce Ada Lovelace." }]);
  });

  test("Choose another student goes back to the list", async () => {
    // Arrange
    mockApi(routes({ "GET /chat/contacts?q=": json([ada]) }));
    await renderApp({ session: ADVISOR, url: "/advisor/messages?filter=alumni" });
    const all = await section("all");
    await fireEvent.press(within(all).getAllByRole("button", { name: "Introduce a student" })[0]);
    await fireEvent.press(await screen.findByRole("button", { name: "Introduce Ada Lovelace" }));

    // Act
    await fireEvent.press(screen.getByRole("button", { name: "Choose another student" }));

    // Assert
    expect(await screen.findByRole("button", { name: "Introduce Ada Lovelace" })).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Send introduction" })).toBeNull();
  });

  test("a failed introduction says so and stays open", async () => {
    // Arrange
    mockApi(
      routes({
        "GET /chat/contacts?q=": json([ada]),
        "POST /chat/conversations": json({ message: "Nope." }, 500),
      }),
    );
    await renderApp({ session: ADVISOR, url: "/advisor/messages?filter=alumni" });
    const all = await section("all");
    await fireEvent.press(within(all).getAllByRole("button", { name: "Introduce a student" })[0]);
    await fireEvent.press(await screen.findByRole("button", { name: "Introduce Ada Lovelace" }));

    // Act
    await fireEvent.press(screen.getByRole("button", { name: "Send introduction" }));

    // Assert
    expect(await screen.findByText("Could not send the introduction. Please try again.")).toBeOnTheScreen();
    expect(screen).toHavePathname("/advisor/messages");
  });
});
