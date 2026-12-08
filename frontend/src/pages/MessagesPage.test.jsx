import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { ChatProvider } from "@/chat/ChatProvider";
import { MessagesPage } from "./MessagesPage";
import { useAuth } from "@/auth/useAuth";
import { fetchAdvisorDashboard } from "@/services/api";
import { fetchAlumni } from "@/services/advisorService";
import {
  connectChat,
  fetchConversations,
  fetchMessages,
  markRead,
  searchContacts,
  sendMessage,
} from "@/services/chatService";
import { fetchMyAlumni, fetchMyAppointments } from "@/services/studentService";

vi.mock("@/services/chatService");
vi.mock("@/hooks/useCharacter", () => ({ useCharacter: () => null }));
vi.mock("@/services/advisorService");
vi.mock("@/services/studentService");
vi.mock("@/services/api");
vi.mock("@/auth/useAuth");
vi.mock("../services/huddleService", () => ({
  fetchHuddle: vi.fn(() => Promise.resolve(null)),
  joinHuddle: vi.fn(() => Promise.resolve(null)),
  leaveHuddle: vi.fn(() => Promise.resolve(null)),
  startHuddle: vi.fn(),
}));

const signedInAs = (role, displayName = "Morgan Thibodaux") =>
  useAuth.mockReturnValue({
    session: { role, token: "tok", profileId: "p-1", displayName, subtitle: role, initials: "MT", email: "m@tulane.edu" },
    logout: vi.fn(),
  });

const ada = { userId: 2, name: "Ada Lovelace", role: "STUDENT", subtitle: "Freeman '27", character: null };
const message = (id, body, mine, sentAt = "2026-12-07T15:00:00Z") => ({
  id,
  conversationId: 1,
  senderId: mine ? 1 : 2,
  mine,
  body,
  sentAt,
});
const summary = (extra = {}) => ({
  id: 1,
  other: ada,
  lastMessage: message(2, "Thursday works for me.", false),
  unreadCount: 0,
  updatedAt: "2026-12-07T15:00:00Z",
  ...extra,
});

let push;
function renderPage(path = "/messages/1", filter = null) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <ChatProvider>
        <Routes>
          <Route path="/messages" element={<MessagesPage filter={filter} />} />
          <Route path="/messages/alumni" element={<MessagesPage filter={filter} />} />
          <Route path="/messages/advisors" element={<MessagesPage filter={filter} />} />
          <Route path="/messages/students" element={<MessagesPage filter={filter} />} />
          <Route path="/messages/:conversationId" element={<MessagesPage filter={filter} />} />
        </Routes>
      </ChatProvider>
    </MemoryRouter>,
  );
}

const anna = { userId: 4, name: "Anna Chen", role: "ALUMNI", subtitle: "Goldman Sachs", character: null };
const bill = { userId: 9, name: "Bill Hudlow", role: "ADVISOR", subtitle: "Freeman School of Business", character: null };
const ANNA_ROW = {
  id: 4, name: "Anna Chen", initials: "AC", school: "Freeman", gradYear: 2022,
  currentRole: "VP, Investment Banking · Goldman Sachs", city: "New York, NY",
  status: "reply", statusLabel: "Replied", snippet: "Happy to chat.",
};

describe("MessagesPage", () => {
  beforeEach(() => {
    // Fake only Date (timers stay real so findBy* waits work): noon local, so
    // "now + 1 hour" is always later today and never crosses midnight.
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 11, 7, 12, 0, 0));
    vi.resetAllMocks();
    Element.prototype.scrollIntoView = vi.fn();
    push = undefined;
    connectChat.mockImplementation(({ onEvent }) => {
      push = onEvent;
      return () => {};
    });
    fetchConversations.mockResolvedValue([summary()]);
    fetchMessages.mockResolvedValue([message(1, "Could we talk about the Goldman round?", true), message(2, "Thursday works for me.", false)]);
    markRead.mockResolvedValue(null);
    searchContacts.mockResolvedValue([]);
    signedInAs("ALUMNI");
    fetchMyAlumni.mockResolvedValue([ANNA_ROW]);
    fetchMyAppointments.mockResolvedValue([]);
    fetchAlumni.mockResolvedValue([]);
    fetchAdvisorDashboard.mockResolvedValue({ alumniRadar: [] });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  test("lists the conversations and shows the open thread's messages", async () => {
    // Arrange / Act
    renderPage();

    // Assert
    const list = await screen.findByRole("complementary", { name: "Conversations" });
    expect(await within(list).findByText("Ada Lovelace")).toBeInTheDocument();
    expect(await screen.findByText("Could we talk about the Goldman round?")).toBeInTheDocument();
    expect(markRead).toHaveBeenCalledWith(1);
  });

  test("sends with Enter, keeps Shift+Enter for a new line, and disables Send while empty", async () => {
    // Arrange
    sendMessage.mockResolvedValue(message(3, "See you then.", true));
    renderPage();
    const box = await screen.findByRole("textbox", { name: "Message Ada Lovelace" });
    expect(screen.getByRole("button", { name: "Send" })).toBeDisabled();

    // Act
    fireEvent.change(box, { target: { value: "See you then." } });
    fireEvent.keyDown(box, { key: "Enter", shiftKey: true });
    expect(sendMessage).not.toHaveBeenCalled();
    fireEvent.keyDown(box, { key: "Enter" });

    // Assert
    await waitFor(() => expect(sendMessage).toHaveBeenCalledWith(1, "See you then."));
    expect(await screen.findAllByText("See you then.")).not.toHaveLength(0);
    await waitFor(() => expect(box).toHaveValue(""));
  });

  test("shows a message that arrives on the live stream, once, in the open thread", async () => {
    // Arrange
    renderPage();
    await screen.findByText("Thursday works for me.", { selector: "[data-slot=bubble-content]" });
    await waitFor(() => expect(push).toBeDefined());

    // Act
    const incoming = message(5, "Also bring your resume.", false, "2026-12-07T15:05:00Z");
    act(() => push("message", { conversationId: 1, message: incoming }));
    act(() => push("message", { conversationId: 1, message: incoming }));

    // Assert
    const thread = screen.getByRole("region", { name: "Conversation" });
    expect(await within(thread).findAllByText("Also bring your resume.")).toHaveLength(1);
  });

  test("counts a stream message in another conversation as unread", async () => {
    // Arrange
    renderPage("/messages");
    const list = await screen.findByRole("complementary", { name: "Conversations" });
    await within(list).findByText("Ada Lovelace");

    // Act
    act(() => push("message", { conversationId: 1, message: message(8, "Quick question.", false, "2026-12-07T16:00:00Z") }));

    // Assert
    expect(await within(list).findByRole("img", { name: "1 unread" })).toBeInTheDocument();
  });

  test("says so when there are no conversations", async () => {
    // Arrange
    fetchConversations.mockResolvedValue([]);

    // Act
    renderPage("/messages");

    // Assert
    expect(await screen.findByText(/No conversations yet/)).toBeInTheDocument();
  });

  test("an alum gets the greeting, New message and the empty right pane", async () => {
    // Arrange
    vi.spyOn(Date.prototype, "getHours").mockReturnValue(9);
    fetchConversations.mockResolvedValue([summary({ unreadCount: 1 })]);

    // Act
    renderPage("/messages");

    // Assert
    expect(screen.getByRole("heading", { level: 1, name: "MORNING, MORGAN." })).toBeInTheDocument();
    expect(await screen.findByText("ONE STUDENT IS WAITING ON A REPLY.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "New message" })).toBeInTheDocument();
    expect(screen.getByText("Choose a conversation, or start a new message.")).toBeInTheDocument();
    vi.mocked(Date.prototype.getHours).mockRestore();
  });

  test("an alum's thread with a student has View resume back to this thread", async () => {
    // Arrange / Act
    renderPage("/messages/1");

    // Assert
    const thread = screen.getByRole("region", { name: "Conversation" });
    expect(await within(thread).findByRole("link", { name: "View resume" })).toHaveAttribute("href", "/resumes/2?from=1");
    expect(within(thread).queryByRole("link", { name: "Open record" })).not.toBeInTheDocument();
    expect(within(thread).queryByRole("button", { name: "Start huddle" })).not.toBeInTheDocument();
  });

  test("an alum's thread without that student (the advisor's intro) has no View resume", async () => {
    // Arrange
    fetchConversations.mockResolvedValue([summary({ other: bill })]);
    fetchMessages.mockResolvedValue([message(1, "I would like to introduce Ada Lovelace.", false)]);

    // Act
    renderPage("/messages/1");

    // Assert
    expect(await screen.findByText("I would like to introduce Ada Lovelace.", { selector: "[data-slot=bubble-content]" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "View resume" })).not.toBeInTheDocument();
  });

  test("a student at /messages gets the conversations beside the Alumni Center", async () => {
    // Arrange
    signedInAs("STUDENT", "Michael Weild");
    fetchConversations.mockResolvedValue([summary({ other: anna, unreadCount: 1 })]);

    // Act
    renderPage("/messages");

    // Assert
    const list = await screen.findByRole("complementary", { name: "Conversations" });
    expect(await within(list).findByRole("img", { name: "1 unread" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1, name: "MESSAGES." })).toBeInTheDocument();
    expect(await screen.findByText("One new reply, from Anna.")).toBeInTheDocument();
    const center = screen.getByRole("region", { name: "Alumni Center" });
    expect(within(center).getByText(/Meet the Tulane grads already doing/)).toBeInTheDocument();
    expect(within(center).getByRole("searchbox", { name: "Search alumni" })).toHaveAttribute("placeholder", "Search by firm, role or city");
    expect(await within(center).findByText("Anna Chen '22")).toBeInTheDocument();
    expect(screen.queryByText("Choose a conversation, or start a new message.")).not.toBeInTheDocument();
  });

  test("a student at /messages/alumni gets the Alumni Center filling the page", async () => {
    // Arrange
    signedInAs("STUDENT", "Michael Weild");
    fetchConversations.mockResolvedValue([summary({ other: anna })]);
    fetchMyAlumni.mockResolvedValue([
      ANNA_ROW,
      { ...ANNA_ROW, id: 5, name: "Rahul Patel", status: null, statusLabel: null, snippet: null },
    ]);

    // Act
    renderPage("/messages/alumni", "alumni");

    // Assert
    expect(await screen.findByRole("region", { name: "Your alumni conversations" })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "New to you" })).toBeInTheDocument();
    expect(screen.queryByRole("complementary", { name: "Conversations" })).not.toBeInTheDocument();
  });

  test("a student at /messages/advisors gets Bill's card, then the thread with him", async () => {
    // Arrange
    signedInAs("STUDENT", "Michael Weild");
    fetchConversations.mockResolvedValue([summary({ other: anna }), summary({ id: 5, other: bill })]);
    fetchMessages.mockResolvedValue([message(7, "See you at 11:30.", false)]);
    fetchMyAppointments.mockResolvedValue([
      { id: 3, withId: 9, withName: "Bill Hudlow", startsAt: new Date(Date.now() + 3_600_000).toISOString(), tags: [] },
    ]);

    // Act
    renderPage("/messages/advisors", "advisors");

    // Assert
    const list = await screen.findByRole("complementary", { name: "Conversations" });
    expect(await within(list).findByText("Bill Hudlow")).toBeInTheDocument();
    expect(within(list).queryByText("Anna Chen")).not.toBeInTheDocument();
    expect(screen.getByText("Bill Hudlow, your advisor.")).toBeInTheDocument();
    expect(await screen.findByRole("heading", { name: "BILL HUDLOW." })).toBeInTheDocument();
    expect(await screen.findByText(/^Next session: today at /)).toBeInTheDocument();
    expect(await screen.findByText("See you at 11:30.", { selector: "[data-slot=bubble-content]" })).toBeInTheDocument();
    expect(fetchMessages).toHaveBeenCalledWith(5);
    expect(screen.queryByRole("button", { name: "Start huddle" })).not.toBeInTheDocument();
  });

  test("a student's advisor from the appointments shows with Message before any conversation", async () => {
    // Arrange
    signedInAs("STUDENT", "Michael Weild");
    fetchConversations.mockResolvedValue([]);
    fetchMyAppointments.mockResolvedValue([
      { id: 3, withId: 9, withName: "Bill Hudlow", startsAt: new Date(Date.now() + 3_600_000).toISOString(), tags: [] },
    ]);

    // Act
    renderPage("/messages/advisors", "advisors");

    // Assert
    expect(await screen.findByRole("heading", { name: "BILL HUDLOW." })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Message" })).toBeInTheDocument();
  });

  test("an advisor at /messages/students sees only the threads with students", async () => {
    // Arrange
    signedInAs("ADVISOR", "Bill Hudlow");
    fetchConversations.mockResolvedValue([summary(), summary({ id: 5, other: anna })]);

    // Act
    renderPage("/messages/students", "students");

    // Assert
    const list = await screen.findByRole("complementary", { name: "Conversations" });
    expect(await within(list).findByText("Ada Lovelace")).toBeInTheDocument();
    expect(within(list).queryByText("Anna Chen")).not.toBeInTheDocument();
    expect(within(list).getByRole("link", { name: /Ada Lovelace/ })).toHaveAttribute("href", "/messages/1?in=students");
    expect(screen.getByText("STUDENTS. NEWEST FIRST.")).toBeInTheDocument();
  });

  test("an advisor's thread with a student adds View resume, Open record and Start huddle", async () => {
    // Arrange
    signedInAs("ADVISOR", "Bill Hudlow");

    // Act
    renderPage("/messages/1?in=students", "students");

    // Assert
    const thread = screen.getByRole("region", { name: "Conversation" });
    expect(await within(thread).findByRole("link", { name: "View resume" })).toHaveAttribute("href", "/resumes/2?from=1");
    expect(within(thread).getByRole("link", { name: "Open record" })).toHaveAttribute("href", "/advisor/students?student=2");
    expect(within(thread).getByRole("button", { name: "Start huddle" })).toBeInTheDocument();
  });

  test("an advisor at /messages/alumni gets the Alumni Center with the advisor extras", async () => {
    // Arrange
    signedInAs("ADVISOR", "Bill Hudlow");
    fetchAlumni.mockResolvedValue([
      { id: 4, name: "Anna Chen", initials: "AC", email: "a@tulane.edu", school: "Freeman", gradYear: 2022,
        currentRole: "VP · Goldman Sachs", city: "New York, NY", studentCount: 1, character: null },
    ]);
    fetchAdvisorDashboard.mockResolvedValue({
      alumniRadar: [{ initials: "AC", name: "Anna Chen '22", school: "Freeman", newRole: "VP · Goldman Sachs",
        city: "New York, NY", matches: 1, matchLabel: "1 student", character: null }],
    });

    // Act
    renderPage("/messages/alumni", "alumni");

    // Assert
    expect(await screen.findByRole("region", { name: "Recent role changes" })).toBeInTheDocument();
    expect(await screen.findAllByRole("button", { name: "Introduce a student" })).toHaveLength(2);
    expect(screen.getByText(/the jobs your students want/)).toBeInTheDocument();
  });

  test("an unknown thread says it was not found", async () => {
    // Arrange / Act
    renderPage("/messages/99");

    // Assert
    expect(await screen.findByText("That conversation was not found.")).toBeInTheDocument();
  });

  test("the Alumni sub-item is chosen, with its count and unread badge, on the Alumni Center", async () => {
    // Arrange
    signedInAs("STUDENT", "Michael Weild");
    fetchConversations.mockResolvedValue([summary({ other: anna, unreadCount: 1 })]);

    // Act
    renderPage("/messages/alumni", "alumni");

    // Assert
    const alumni = await screen.findByRole("link", { name: /^Alumni/ });
    expect(alumni).toHaveAttribute("href", "/messages/alumni");
    expect(alumni).toHaveAttribute("aria-current", "page");
    await waitFor(() => expect(within(alumni).getAllByText("1")).toHaveLength(2));
  });
});
