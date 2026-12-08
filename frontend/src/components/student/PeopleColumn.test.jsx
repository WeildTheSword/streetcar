import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { PeopleColumn } from "./PeopleColumn";
import { ChatContext, IDLE_CHAT } from "@/chat/chatContext";
import { fetchVoiceAvailability } from "@/services/studentService";

vi.mock("@/services/studentService");

const convo = (id, name, minutesAgo, extra = {}) => ({
  id,
  other: { userId: id * 10, name, role: "ALUMNI", subtitle: `${name} works here`, character: null },
  lastMessage: { id: id * 100, body: `Hello from ${name}`, mine: false, sentAt: new Date(Date.now() - minutesAgo * 60_000).toISOString() },
  updatedAt: new Date(Date.now() - minutesAgo * 60_000).toISOString(),
  unreadCount: 0,
  ...extra,
});

const CONVERSATIONS = [
  convo(7, "Anna Chen", 12, { unreadCount: 1 }),
  convo(3, "Bill Hudlow", 90, { other: { userId: 1, name: "Bill Hudlow", role: "ADVISOR", subtitle: null, character: null } }),
  convo(5, "David Chen", 240, { lastMessage: { id: 9, body: "Thanks for the tips", mine: true, sentAt: new Date().toISOString() } }),
  convo(2, "Rachel Pham", 60 * 30),
];

const CONCERNS = [{ title: "The technical screen", detail: "Froze on an LBO walk-through.", tone: "rose" }];

const renderPeople = (conversations = CONVERSATIONS) =>
  render(
    <ChatContext.Provider value={{ ...IDLE_CHAT, conversations }}>
      <MemoryRouter initialEntries={["/student"]}>
        <Routes>
          <Route path="/student" element={<PeopleColumn concerns={CONCERNS} />} />
          <Route path="/messages/:id" element={<p>Thread open</p>} />
        </Routes>
      </MemoryRouter>
    </ChatContext.Provider>,
  );

describe("PeopleColumn", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    fetchVoiceAvailability.mockResolvedValue({ available: false });
  });

  test("renders PEOPLE with the latest replies, the newest three, and On your mind", () => {
    // Arrange, Act
    renderPeople();

    // Assert
    const column = screen.getByRole("region", { name: "PEOPLE" });
    expect(within(column).getByText("1 new reply")).toBeInTheDocument();
    expect(within(column).getByText("Latest replies")).toBeInTheDocument();
    expect(within(column).getByRole("link", { name: "Open Messages" })).toHaveAttribute("href", "/messages");
    const replies = within(screen.getByRole("list", { name: "Latest replies" })).getAllByRole("link");
    expect(replies.map((a) => a.getAttribute("href"))).toEqual(["/messages/7", "/messages/3", "/messages/5"]);
    expect(replies[0]).toHaveTextContent("Anna Chen");
    expect(replies[0]).toHaveTextContent("Hello from Anna Chen");
    expect(replies[1]).toHaveTextContent("Advisor");
    expect(replies[2]).toHaveTextContent("You: Thanks for the tips");
    expect(screen.queryByText("Rachel Pham")).not.toBeInTheDocument();
    expect(within(column).getByText("On your mind")).toBeInTheDocument();
    expect(within(column).getByText("The technical screen.")).toBeInTheDocument();
  });

  test("a reply opens its thread", () => {
    // Arrange
    renderPeople();

    // Act
    fireEvent.click(screen.getByRole("link", { name: /Anna Chen/ }));

    // Assert
    expect(screen.getByText("Thread open")).toBeInTheDocument();
  });

  test("On your mind still edits as before", () => {
    // Arrange
    renderPeople();

    // Act
    fireEvent.click(screen.getByRole("button", { name: "Edit" }));

    // Assert
    expect(screen.getByRole("form", { name: "Edit your concerns" })).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Concern 1 title" })).toHaveValue("The technical screen");
  });

  test("with no conversations it says so, and counts two new replies in the plural", () => {
    // Arrange, Act
    const { unmount } = renderPeople([]);

    // Assert
    expect(screen.getByText("No conversations yet.")).toBeInTheDocument();
    unmount();
    renderPeople([convo(1, "A One", 1, { unreadCount: 2 }), convo(2, "B Two", 2, { unreadCount: 1 })]);
    expect(screen.getByText("2 new replies")).toBeInTheDocument();
  });
});
