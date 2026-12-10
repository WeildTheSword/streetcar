import { fireEvent, screen, within } from "@testing-library/react-native";
import { ADVISOR, ALUMNI, STUDENT, backToRealTimers, json, mockApi, renderApp } from "../testing/renderApp";
import { openStream } from "../lib/chatStream";
import { partOfDay } from "../lib/greeting";

jest.unmock("../lib/chatApi");
jest.mock("../lib/chatStream", () => ({ openStream: jest.fn() }));

const person = (userId, name, role) => ({ userId, name, role, subtitle: `${role} subtitle`, character: null });
const convo = (id, other, sentAt, unreadCount = 0) => ({
  id,
  other,
  lastMessage: { id: id * 10, conversationId: id, senderId: other.userId, mine: false, body: `Hello from ${other.name}`, sentAt },
  unreadCount,
  updatedAt: sentAt,
});

const mia = person(2, "Mia Stone", "STUDENT");
const noah = person(3, "Noah Reed", "STUDENT");
const anna = person(4, "Anna Chen", "ALUMNI");
const bill = person(5, "Bill Hudlow", "ADVISOR");

const names = () => screen.getAllByTestId("conversation-row").map((row) => row.props.accessibilityLabel);

beforeEach(() => {
  openStream.mockImplementation(() => () => {});
});
afterEach(async () => {
  await backToRealTimers();
});

describe("the advisor's Messages", () => {
  const routes = () => ({
    "GET /chat/conversations": json([
      convo(1, mia, "2026-12-07T09:00:00", 1),
      convo(2, noah, "2026-12-06T09:00:00"),
      convo(3, anna, "2026-12-05T09:00:00", 1),
    ]),
    "GET /me/character": json(null, 204),
  });

  test("shows All, Students and Alumni with counts and dots, and New message", async () => {
    // Arrange
    mockApi(routes());

    // Act
    await renderApp({ session: ADVISOR, url: "/advisor/messages" });

    // Assert
    expect(await screen.findByRole("header", { name: "MESSAGES." })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "All, unread" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Students, 2, unread" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Alumni, 1, unread" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "New message" })).toBeOnTheScreen();
    expect(names()).toEqual(["Mia Stone, unread", "Noah Reed", "Anna Chen, unread"]);
  });

  test("Students shows only the student threads", async () => {
    // Arrange
    mockApi(routes());
    await renderApp({ session: ADVISOR, url: "/advisor/messages" });
    await screen.findAllByTestId("conversation-row");

    // Act
    await fireEvent.press(screen.getByRole("button", { name: "Students, 2, unread" }));

    // Assert
    expect(await screen.findByText("STUDENTS. ONE NEW, FROM MIA.")).toBeOnTheScreen();
    expect(names()).toEqual(["Mia Stone, unread", "Noah Reed"]);
  });

  test("opens on the segment named in the link, Alumni being the Alumni Center", async () => {
    // Arrange
    mockApi({
      ...routes(),
      "GET /advisor/alumni": json([{ id: 4, name: "Anna Chen", initials: "AC", gradYear: 2022, school: "Freeman", currentRole: "VP", city: "New York", studentCount: 1 }]),
      "GET /advisors/bill/dashboard": json({ alumniRadar: [] }),
    });

    // Act
    await renderApp({ session: ADVISOR, url: "/advisor/messages?filter=alumni" });

    // Assert
    const yours = await screen.findByTestId("alumni-section-conversations");
    expect(within(yours).getByText("Anna Chen '22")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Alumni, 1, unread" })).toBeSelected();
    expect(screen.queryByTestId("conversation-row")).toBeNull();
  });
});

describe("the alum's Messages", () => {
  const alum = { ...ALUMNI, displayName: "Anna Chen" };
  const routes = (list) => ({ "GET /chat/conversations": json(list), "GET /me/character": json(null, 204) });

  test("greets by part of day and first name and counts the students waiting", async () => {
    // Arrange
    mockApi(routes([convo(1, mia, "2026-12-07T09:00:00", 1), convo(2, noah, "2026-12-06T09:00:00", 2), convo(3, bill, "2026-12-05T09:00:00", 1)]));

    // Act
    await renderApp({ session: alum, url: "/alumni" });

    // Assert
    expect(await screen.findByRole("header", { name: `${partOfDay()}, ANNA.` })).toBeOnTheScreen();
    expect(screen.getByText("TWO STUDENTS ARE WAITING ON A REPLY.")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "New message" })).toBeOnTheScreen();
    expect(names()).toEqual(["Mia Stone, unread", "Noah Reed, unread", "Bill Hudlow, unread"]);
    expect(screen.queryByRole("button", { name: /^All/ })).toBeNull();
  });

  test("says one student, and no one, in their own words", async () => {
    // Arrange
    mockApi(routes([convo(1, mia, "2026-12-07T09:00:00", 1)]));

    // Act
    await renderApp({ session: alum, url: "/alumni" });

    // Assert
    expect(await screen.findByText("ONE STUDENT IS WAITING ON A REPLY.")).toBeOnTheScreen();
  });

  test("says no one is waiting when nothing is unread", async () => {
    // Arrange
    mockApi(routes([convo(1, mia, "2026-12-07T09:00:00")]));

    // Act
    await renderApp({ session: alum, url: "/alumni" });

    // Assert
    expect(await screen.findByText("NO ONE IS WAITING ON A REPLY.")).toBeOnTheScreen();
  });
});

describe("the student's Messages stays", () => {
  test("a student still sees the Alumni and Advisors segments", async () => {
    // Arrange
    mockApi({ "GET /chat/conversations": json([convo(1, anna, "2026-12-07T09:00:00")]), "GET /me/character": json(null, 204) });

    // Act
    await renderApp({ session: STUDENT, url: "/student/messages" });

    // Assert
    expect(await screen.findByRole("button", { name: "Advisors, 0" })).toBeOnTheScreen();
  });
});
