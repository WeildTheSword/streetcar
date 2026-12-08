import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { AdvisorCard } from "./AdvisorCard";
import { useChat } from "@/chat/useChat";

vi.mock("@/chat/useChat");

const bill = { userId: 9, name: "Bill Hudlow", subtitle: "Freeman School of Business", character: null };

function Where() {
  const { pathname, search } = useLocation();
  return <p data-testid="where">{pathname + search}</p>;
}

const renderCard = (props) =>
  render(
    <MemoryRouter initialEntries={["/messages/advisors"]}>
      <Routes>
        <Route path="*" element={<><AdvisorCard advisor={bill} {...props} /><Where /></>} />
      </Routes>
    </MemoryRouter>,
  );

describe("AdvisorCard", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  test("shows the advisor's name, title and next session from the appointments", () => {
    // Arrange
    useChat.mockReturnValue({ start: vi.fn() });
    const inTwoDays = new Date(Date.now() + 2 * 86_400_000);
    inTwoDays.setHours(11, 30, 0, 0);
    const appointments = [
      { id: 1, withId: 9, withName: "Bill Hudlow", startsAt: inTwoDays.toISOString(), tags: [] },
      { id: 2, withId: 5, withName: "Someone Else", startsAt: new Date(Date.now() + 86_400_000).toISOString(), tags: [] },
    ];

    // Act
    renderCard({ appointments, conversationId: 12 });

    // Assert
    expect(screen.getByText("Your advisor")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "BILL HUDLOW." })).toBeInTheDocument();
    expect(screen.getByText("Freeman School of Business")).toBeInTheDocument();
    const day = inTwoDays.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });
    expect(screen.getByText(`Next session: ${day} at 11:30 AM`)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Advising sessions on My Path" })).toHaveAttribute("href", "/student#sessions");
    expect(screen.queryByRole("button", { name: "Message" })).not.toBeInTheDocument();
  });

  test("with no session booked it says so", () => {
    // Arrange
    useChat.mockReturnValue({ start: vi.fn() });

    // Act
    renderCard({ appointments: [], conversationId: 12 });

    // Assert
    expect(screen.getByText("No session booked yet.")).toBeInTheDocument();
  });

  test("Message opens the thread with the advisor under Advisors", async () => {
    // Arrange
    const start = vi.fn().mockResolvedValue({ id: 44 });
    useChat.mockReturnValue({ start });
    renderCard({ appointments: [], conversationId: null });

    // Act
    fireEvent.click(screen.getByRole("button", { name: "Message" }));

    // Assert
    await waitFor(() => expect(screen.getByTestId("where")).toHaveTextContent("/messages/44?in=advisors"));
    expect(start).toHaveBeenCalledWith({ userId: 9 });
  });
});
