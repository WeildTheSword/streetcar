import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { AdvisingSessionsSection } from "./AdvisingSessionsSection";
import { ChatContext, IDLE_CHAT } from "@/chat/chatContext";
import { openConversation } from "@/services/chatService";

vi.mock("@/services/chatService");

const NOW = new Date(2026, 11, 7, 9, 14);
const at = (month, day, hour, minute = 0) => new Date(2026, month, day, hour, minute).toISOString();
const session = (id, startsAt, tags = []) => ({
  id,
  withId: 1,
  withName: "Bill Hudlow",
  withCharacter: null,
  startsAt,
  tags,
});

const APPOINTMENTS = [
  session(1, at(9, 2, 10), ["First meeting", "Ticket"]),
  session(2, at(9, 29, 14), ["Goldman prep"]),
  session(3, at(10, 12, 11, 30), ["Resume review", "IB timeline"]),
  session(4, at(11, 7, 11, 30), ["Goldman Round 2", "LBO walk-through"]),
];

const renderSessions = (props = {}, conversations = null) =>
  render(
    <ChatContext.Provider value={{ ...IDLE_CHAT, conversations }}>
      <MemoryRouter initialEntries={["/student"]}>
        <Routes>
          <Route path="/student" element={<AdvisingSessionsSection appointments={APPOINTMENTS} now={NOW} {...props} />} />
          <Route path="/messages/:id" element={<p>Thread open</p>} />
        </Routes>
      </MemoryRouter>
    </ChatContext.Provider>,
  );

describe("AdvisingSessionsSection", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  test("renders Sessions with Bill: upcoming and past, each with its tags", () => {
    // Arrange, Act
    renderSessions();

    // Assert
    const section = screen.getByRole("region", { name: "SESSIONS WITH BILL." });
    expect(section).toHaveAttribute("id", "sessions");
    expect(within(section).getByText("Advising sessions")).toBeInTheDocument();
    expect(within(section).getByText("1 booked · 3 past")).toBeInTheDocument();

    const upcoming = within(section).getByRole("region", { name: "Upcoming" });
    expect(within(upcoming).getByText("1 booked")).toBeInTheDocument();
    expect(within(upcoming).getByText("Bill Hudlow")).toBeInTheDocument();
    expect(within(upcoming).getByText("Today, Dec 7, 11:30 AM · Goldring-Woldenberg 340")).toBeInTheDocument();
    expect(within(upcoming).getByText("Goldman Round 2")).toBeInTheDocument();
    expect(within(upcoming).getByText("LBO walk-through")).toBeInTheDocument();

    const past = within(section).getByRole("region", { name: "Past" });
    expect(within(past).getByText("3 sessions")).toBeInTheDocument();
    const rows = within(past).getAllByRole("listitem");
    expect(rows.map((row) => row.textContent)).toEqual([
      "Bill HudlowNov 12, 2026, 11:30 AMResume reviewIB timeline",
      "Bill HudlowOct 29, 2026, 2:00 PMGoldman prep",
      "Bill HudlowOct 2, 2026, 10:00 AMFirst meetingTicket",
    ]);
  });

  test("Message Bill opens the thread with the advisor through the chat service", async () => {
    // Arrange
    openConversation.mockResolvedValue({ id: 12 });
    renderSessions();

    // Act
    fireEvent.click(screen.getByRole("button", { name: "Message Bill" }));

    // Assert
    expect(openConversation).toHaveBeenCalledWith({ userId: 1 });
    expect(await screen.findByText("Thread open")).toBeInTheDocument();
  });

  test("with nothing booked it says so, and still offers Message Bill from the advisor's conversation", () => {
    // Arrange
    const conversations = [
      { id: 4, other: { userId: 5, name: "Bill Hudlow", role: "ADVISOR", subtitle: null, character: null }, unreadCount: 0 },
    ];

    // Act
    renderSessions({ appointments: [] }, conversations);

    // Assert
    expect(screen.getByRole("region", { name: "SESSIONS WITH BILL." })).toBeInTheDocument();
    expect(screen.getByText("Nothing booked. Your advisor schedules sessions from their console.")).toBeInTheDocument();
    expect(screen.getByText("No past sessions yet.")).toBeInTheDocument();
    expect(screen.getByText("0 booked · 0 past")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Message Bill" })).toBeInTheDocument();
  });

  test("with no advisor known it names none and offers no button", () => {
    // Arrange, Act
    renderSessions({ appointments: [] });

    // Assert
    expect(screen.getByRole("region", { name: "SESSIONS WITH YOUR ADVISOR." })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Message/ })).not.toBeInTheDocument();
  });

  test("a session under way still counts as upcoming", () => {
    // Arrange, Act
    renderSessions({ now: new Date(2026, 11, 7, 11, 40) });

    // Assert
    expect(screen.getByText("1 booked · 3 past")).toBeInTheDocument();
  });

  test("while loading, and when the sessions cannot be read, it says so", () => {
    // Arrange, Act
    const { unmount } = renderSessions({ appointments: null });

    // Assert
    expect(screen.getByText("Loading your sessions…")).toBeInTheDocument();
    unmount();
    renderSessions({ appointments: null, error: "Unable to load your appointments. Please try again." });
    expect(screen.getByRole("alert")).toHaveTextContent("Unable to load your appointments. Please try again.");
  });
});
