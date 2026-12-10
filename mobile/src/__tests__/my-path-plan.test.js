import { fireEvent, screen, waitFor, within } from "@testing-library/react-native";
import { STUDENT, backToRealTimers, bodiesSent, json, mockApi, renderApp } from "../testing/renderApp";
import { openStream } from "../lib/chatStream";
import { planMeta } from "../components/student/PlanSection";

jest.unmock("../lib/chatApi");
jest.mock("../lib/chatStream", () => ({ openStream: jest.fn() }));

/* the student's portal, as GET /students/{id} gives it */
const PORTAL = {
  id: "morgan",
  targetRole: "Investment Banker",
  matchPercent: 87,
  matchBasis: "Matched on coursework and GPA.",
  adjacentPaths: [{ title: "Private Equity Analyst", fitPercent: 79 }],
  weeklyActions: [
    { key: "update-resume-headline", title: "Update resume headline", detail: "Swapped aspiring for analyst.", meta: "Done Nov 12", done: true },
    { key: "submit-ib-applications", title: "Submit 4 more IB applications", detail: "You are at 14.", meta: "Due Fri", done: false },
    { key: "c-4", title: "Review the reply with your advisor", detail: "Bring it to the meeting.", meta: "Due Wed", done: false },
  ],
  firms: [
    { name: "Stifel", mark: "SF", subtitle: "IB Analyst · Freeman pipeline school", favorite: true },
    { name: "Goldman Sachs", mark: "GS", subtitle: "IB Summer Analyst · NYC · 5 Freeman alumni", favorite: true },
  ],
  courses: [],
  concerns: [],
};
/* 9:14 on Monday, December 7, local time */
const MONDAY = new Date(2026, 11, 7, 9, 14, 52);

const anna = { userId: 2, name: "Anna Chen", role: "ALUMNI", subtitle: "VP, Investment Banking · Goldman Sachs", character: null };
const david = { userId: 3, name: "David Chen", role: "ALUMNI", subtitle: "JPMorgan M&A", character: null };
const rachel = { userId: 4, name: "Rachel Pham", role: "ALUMNI", subtitle: "Evercore M&A", character: null };
const bill = { userId: 1, name: "Bill Hudlow", role: "ADVISOR", subtitle: "Career advisor", character: null };
const convo = (id, other, body, sentAt, unreadCount = 0) => ({
  id,
  other,
  lastMessage: { id: id * 10, conversationId: id, senderId: 1, mine: false, body, sentAt },
  unreadCount,
  updatedAt: sentAt,
});
/* given oldest first, so People has to sort them itself */
const CONVERSATIONS = [
  convo(4, rachel, "Draft: Hi Rachel", "2026-12-04T10:00:00"),
  convo(3, david, "Thanks for the modeling tips", "2026-12-05T10:00:00"),
  convo(2, bill, "See you at 11:30", "2026-12-07T09:02:00"),
  convo(1, anna, "Happy to chat Thursday", "2026-12-07T09:10:00", 1),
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

const routes = (more = {}) => ({
  "GET /students/morgan": json(PORTAL),
  "GET /chat/conversations": json([]),
  "GET /me/onboarding": json({ expectedGraduation: "May 2027" }),
  ...more,
});

beforeEach(() => {
  openStream.mockImplementation(() => () => {});
});
afterEach(async () => {
  await backToRealTimers();
});

describe("Plan on My Path", () => {
  test("is headed PLAN with the date and the weeks to graduation, then Your goal and This week", async () => {
    // Arrange
    jest.useFakeTimers({ now: MONDAY });
    mockApi(routes({ "GET /me/goal": json({ targetRole: "Investment Banker", targetCompany: "Goldman Sachs" }) }));

    // Act
    await renderApp({ session: STUDENT, url: "/student" });
    const plan = await screen.findByTestId("plan-section");

    // Assert
    expect(within(plan).getByRole("header", { name: "PLAN" })).toBeOnTheScreen();
    expect(await within(plan).findByText("December 7 · 23 weeks to graduation")).toBeOnTheScreen();
    expect(within(plan).getByText("Your goal")).toBeOnTheScreen();
    expect(within(plan).getByRole("button", { name: "Target role: Investment Banker. Change" })).toBeOnTheScreen();
    expect(within(plan).getByRole("button", { name: "Target company: Goldman Sachs. Change" })).toBeOnTheScreen();
    expect(within(plan).getByTestId("week-done")).toHaveTextContent("1 of 3 done");
  });

  test("the meta is the date alone when graduation is unknown or past", () => {
    // Arrange
    const now = new Date(2026, 11, 7);

    // Act
    const unknown = planMeta(now, null);
    const past = planMeta(now, "May 2025");
    const oneWeek = planMeta(now, "December 2026");

    // Assert
    expect(unknown).toBe("December 7");
    expect(past).toBe("December 7");
    expect(oneWeek).toBe("December 7 · 2 weeks to graduation");
  });

  test("Target role opens Change your goal on the roles, and Target company on the firms", async () => {
    // Arrange
    mockApi(routes({ "GET /me/goal": json(null, 204) }));
    await renderApp({ session: STUDENT, url: "/student" });
    const plan = await screen.findByTestId("plan-section");

    // Act
    await fireEvent.press(within(plan).getByRole("button", { name: "Target role: Investment Banker. Change" }));

    // Assert
    expect(screen.getByRole("header", { name: "Choose your target role" })).toBeOnTheScreen();
    expect(within(screen.getByTestId("change-goal")).getByRole("button", { name: "Private Equity Analyst, 79% fit" })).toBeOnTheScreen();

    // Act
    await fireEvent.press(screen.getByTestId("sheet-backdrop", { includeHiddenElements: true }));
    await fireEvent.press(within(plan).getByRole("button", { name: "Target company: Goldman Sachs. Change" }));

    // Assert
    expect(screen.getByRole("header", { name: "Choose your target company" })).toBeOnTheScreen();
  });

  test("a goal the server refuses is put back, and Plan says it could not save", async () => {
    // Arrange
    mockApi(routes({ "GET /me/goal": json(null, 204), "PUT /me/goal": json({ message: "No" }, 500) }));
    await renderApp({ session: STUDENT, url: "/student" });
    const plan = await screen.findByTestId("plan-section");
    await fireEvent.press(within(plan).getByRole("button", { name: "Target role: Investment Banker. Change" }));

    // Act
    await fireEvent.press(within(screen.getByTestId("change-goal")).getByRole("button", { name: "Private Equity Analyst, 79% fit" }));

    // Assert
    expect(await within(plan).findByText("Could not save that. Check your connection and try again.")).toBeOnTheScreen();
    expect(within(plan).getByRole("button", { name: "Target role: Investment Banker. Change" })).toBeOnTheScreen();
  });
});

describe("This week, editing", () => {
  test("Add an action opens a form with a title, details and a due date on the wheel, and Save sends it", async () => {
    // Arrange
    jest.useFakeTimers({ now: MONDAY });
    const mine = { key: "c-9", title: "Coffee chat", detail: "Ask about the move.", meta: "Due Fri, Dec 11", done: false };
    const fetchMock = mockApi(routes({ "POST /me/weekly-actions": json([...PORTAL.weeklyActions, mine]) }));
    await renderApp({ session: STUDENT, url: "/student" });
    await screen.findByTestId("week-stack");

    // Act
    await fireEvent.press(screen.getByRole("button", { name: "Add an action" }));
    const form = screen.getByTestId("week-form");
    await fireEvent.changeText(within(form).getByLabelText("Title"), "Coffee chat");
    await fireEvent.changeText(within(form).getByLabelText("Details"), "Ask about the move.");
    await fireEvent.press(within(form).getByRole("button", { name: "Due, Not set" }));
    await fireEvent.press(screen.getByRole("button", { name: "Fri, Dec 11" }));
    await fireEvent.press(screen.getByRole("button", { name: "Done" }));
    expect(within(form).getByRole("button", { name: "Due, Dec 11, 2026" })).toBeOnTheScreen();
    await fireEvent.press(within(form).getByRole("button", { name: "Save" }));

    // Assert
    expect(bodiesSent(fetchMock, "POST", "/me/weekly-actions")).toEqual([{ title: "Coffee chat", detail: "Ask about the move.", due: "Fri, Dec 11" }]);
    await waitFor(() => expect(screen.getByTestId("week-done")).toHaveTextContent("1 of 4 done"));
    expect(screen.queryByTestId("week-form")).toBeNull();
  });

  test("the form hides Add an action while it is open, and Cancel closes it without saving", async () => {
    // Arrange
    const fetchMock = mockApi(routes());
    await renderApp({ session: STUDENT, url: "/student" });
    await screen.findByTestId("week-stack");
    await fireEvent.press(screen.getByRole("button", { name: "Add an action" }));
    expect(screen.queryByRole("button", { name: "Add an action" })).toBeNull();

    // Act
    await fireEvent.press(within(screen.getByTestId("week-form")).getByRole("button", { name: "Cancel" }));

    // Assert
    expect(screen.queryByTestId("week-form")).toBeNull();
    expect(screen.getByRole("button", { name: "Add an action" })).toBeOnTheScreen();
    expect(bodiesSent(fetchMock, "POST", "/me/weekly-actions")).toEqual([]);
  });

  test("Save and Cancel and the due date are at least 44 points tall", async () => {
    // Arrange
    mockApi(routes());
    await renderApp({ session: STUDENT, url: "/student" });
    await screen.findByTestId("week-stack");

    // Act
    await fireEvent.press(screen.getByRole("button", { name: "Add an action" }));

    // Assert
    const form = screen.getByTestId("week-form");
    for (const name of ["Save", "Cancel", "Due, Not set"]) {
      expect(within(form).getByRole("button", { name })).toHaveStyle({ minHeight: 44 });
    }
  });

  test("the student's own action has a remove, and Show all opens the stack to Show less", async () => {
    // Arrange
    mockApi(routes());
    await renderApp({ session: STUDENT, url: "/student" });
    await screen.findByTestId("week-stack");

    // Act
    await fireEvent.press(screen.getByRole("button", { name: "Show all 3" }));

    // Assert
    expect(screen.getByRole("button", { name: "Show less" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Remove Review the reply with your advisor", includeHiddenElements: true })).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Remove Submit 4 more IB applications", includeHiddenElements: true })).toBeNull();
  });
});

describe("People on My Path", () => {
  test("Latest replies shows the newest three conversations, the new one marked, under PEOPLE", async () => {
    // Arrange
    mockApi(routes({ "GET /chat/conversations": json(CONVERSATIONS) }));

    // Act
    await renderApp({ session: STUDENT, url: "/student" });
    const people = await screen.findByTestId("people-section");
    await within(people).findByText("Anna Chen");

    // Assert
    expect(within(people).getByRole("header", { name: "PEOPLE" })).toBeOnTheScreen();
    expect(within(people).getByText("1 new reply")).toBeOnTheScreen();
    expect(within(people).getByText("Latest replies")).toBeOnTheScreen();
    const rows = within(people).getAllByTestId("conversation-row");
    expect(rows.map((row) => row.props.accessibilityLabel)).toEqual(["Anna Chen, unread", "Bill Hudlow", "David Chen"]);
    expect(within(rows[0]).getByTestId("unread-dot")).toBeOnTheScreen();
    expect(within(people).queryByText("Rachel Pham")).toBeNull();
  });

  test("a reply opens its thread", async () => {
    // Arrange
    mockApi(routes({ "GET /chat/conversations": json(CONVERSATIONS), "GET /chat/conversations/1/messages": json([]) }));
    await renderApp({ session: STUDENT, url: "/student" });
    const people = await screen.findByTestId("people-section");

    // Act
    await fireEvent.press(await within(people).findByRole("button", { name: "Anna Chen, unread" }));

    // Assert
    await waitFor(() => expect(screen).toHavePathname("/messages/1"));
  });

  test("Open Messages goes to the Messages tab", async () => {
    // Arrange
    mockApi(routes({ "GET /chat/conversations": json(CONVERSATIONS) }));
    await renderApp({ session: STUDENT, url: "/student" });
    const people = await screen.findByTestId("people-section");

    // Act
    await fireEvent.press(within(people).getByRole("button", { name: "Open Messages" }));

    // Assert
    await waitFor(() => expect(screen).toHavePathname("/student/messages"));
  });

  test("with no conversations it says so, and no count of new replies", async () => {
    // Arrange
    mockApi(routes());

    // Act
    await renderApp({ session: STUDENT, url: "/student" });
    const people = await screen.findByTestId("people-section");

    // Assert
    expect(await within(people).findByText("No conversations yet.")).toBeOnTheScreen();
    expect(within(people).queryByText(/new repl/)).toBeNull();
  });

  test("On your mind offers Type it out when nothing is saved, and Edit once something is", async () => {
    // Arrange
    mockApi(routes({ "GET /me/concerns": json([]), "GET /me/voice": json({ available: false }) }));
    await renderApp({ session: STUDENT, url: "/student" });
    const people = await screen.findByTestId("people-section");

    // Act
    await fireEvent.press(await within(people).findByRole("button", { name: "Type it out" }));

    // Assert
    expect(within(people).getByLabelText("Concern 1 title")).toBeOnTheScreen();
    expect(within(people).queryByRole("button", { name: "Edit" })).toBeNull();
  });
});

describe("the page after this task", () => {
  test("Plan, then People, come under the skyline, and the old goal, week and concerns cards are gone", async () => {
    // Arrange
    mockApi(routes({ "GET /me/concerns": json([{ title: "The technical screen", detail: "Froze on an LBO." }]) }));

    // Act
    await renderApp({ session: STUDENT, url: "/student" });
    await screen.findByTestId("people-section");

    // Assert
    const seen = testIDs();
    const order = ["skyline", "plan-section", "week-stack", "people-section"].map((id) => seen.indexOf(id));
    expect(order.every((place) => place >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    expect(seen.filter((id) => id === "week-stack")).toHaveLength(1);
    expect(screen.getAllByText("Your goal")).toHaveLength(1);
    expect(screen.queryByText("What is on your mind")).toBeNull();
    expect(await screen.findByText("On your mind")).toBeOnTheScreen();
  });
});
