import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { ChatProvider } from "@/chat/ChatProvider";
import { MessagesPage } from "./MessagesPage";
import {
  connectChat,
  fetchConversations,
  fetchMessages,
  markRead,
  searchContacts,
  sendMessage,
} from "@/services/chatService";

vi.mock("@/services/chatService");
vi.mock("@/hooks/useCharacter", () => ({ useCharacter: () => null }));
vi.mock("@/services/advisorService");
vi.mock("@/auth/useAuth", () => ({
  useAuth: () => ({
    session: { role: "ALUMNI", token: "tok", displayName: "Morgan Thibodaux", subtitle: "Alumni", initials: "MT", email: "m@tulane.edu" },
    logout: vi.fn(),
  }),
}));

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
function renderPage(path = "/messages/1") {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <ChatProvider>
        <Routes>
          <Route path="/messages" element={<MessagesPage />} />
          <Route path="/messages/:conversationId" element={<MessagesPage />} />
        </Routes>
      </ChatProvider>
    </MemoryRouter>,
  );
}

describe("MessagesPage", () => {
  beforeEach(() => {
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
});
