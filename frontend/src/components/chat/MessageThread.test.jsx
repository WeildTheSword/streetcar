import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { Composer, MessageList, ThreadHeader } from "./MessageThread";
import { startHuddle } from "../../services/huddleService";

vi.mock("../../services/huddleService", () => ({
  fetchHuddle: vi.fn(() => Promise.resolve(null)),
  joinHuddle: vi.fn(() => Promise.resolve(null)),
  leaveHuddle: vi.fn(() => Promise.resolve(null)),
  startHuddle: vi.fn(),
}));

const person = (role, extra = {}) => ({ userId: 7, name: "Ada Lovelace", role, subtitle: "Freeman '27", character: null, ...extra });
const convo = (other) => ({ id: 31, other, lastMessage: null, unreadCount: 0 });

const renderHeader = (viewerRole, other) =>
  render(
    <MemoryRouter>
      <ThreadHeader viewerRole={viewerRole} conversation={convo(other)} conversationId={31} backTo="/messages/students" />
    </MemoryRouter>,
  );

describe("ThreadHeader", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test("an advisor in a thread with a student gets View resume, Open record and Start huddle", () => {
    // Arrange / Act
    renderHeader("ADVISOR", person("STUDENT"));

    // Assert
    expect(screen.getByRole("heading", { name: "Ada Lovelace" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to conversations" })).toHaveAttribute("href", "/messages/students");
    expect(screen.getByRole("link", { name: "View resume" })).toHaveAttribute("href", "/resumes/7?from=31");
    expect(screen.getByRole("link", { name: "Open record" })).toHaveAttribute("href", "/advisor/students?student=7");
    expect(screen.getByRole("button", { name: "Start huddle" })).toBeInTheDocument();
  });

  test("an alum in a thread with a student gets View resume only", () => {
    // Arrange / Act
    renderHeader("ALUMNI", person("STUDENT"));

    // Assert
    expect(screen.getByRole("link", { name: "View resume" })).toHaveAttribute("href", "/resumes/7?from=31");
    expect(screen.queryByRole("link", { name: "Open record" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Start huddle" })).not.toBeInTheDocument();
  });

  test("an alum in a thread without that student (with the advisor who introduced them) gets no View resume", () => {
    // Arrange / Act
    renderHeader("ALUMNI", person("ADVISOR", { userId: 9, name: "Bill Hudlow" }));

    // Assert
    expect(screen.queryByRole("link", { name: "View resume" })).not.toBeInTheDocument();
  });

  test("an advisor gets Start huddle with an alum but not with another advisor", () => {
    // Arrange / Act
    const { unmount } = renderHeader("ADVISOR", person("ALUMNI", { name: "Anna Chen" }));

    // Assert
    expect(screen.getByRole("button", { name: "Start huddle" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "View resume" })).not.toBeInTheDocument();
    unmount();
    renderHeader("ADVISOR", person("ADVISOR", { name: "Pat Advisor" }));
    expect(screen.queryByRole("button", { name: "Start huddle" })).not.toBeInTheDocument();
  });

  test("a student never gets Start huddle, View resume or Open record", () => {
    // Arrange / Act
    renderHeader("STUDENT", person("ADVISOR", { name: "Bill Hudlow" }));

    // Assert
    expect(screen.queryByRole("button", { name: "Start huddle" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "View resume" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Open record" })).not.toBeInTheDocument();
  });

  test("Start huddle starts one with the other person", async () => {
    // Arrange
    startHuddle.mockResolvedValue({ id: 1 });
    renderHeader("ADVISOR", person("STUDENT"));

    // Act
    fireEvent.click(screen.getByRole("button", { name: "Start huddle" }));

    // Assert
    await waitFor(() => expect(startHuddle).toHaveBeenCalledWith(7));
  });
});

describe("MessageList and Composer", () => {
  beforeEach(() => {
    Element.prototype.scrollIntoView = vi.fn();
  });

  test("puts the bubbles under their day heading", () => {
    // Arrange
    const messages = [{ id: 1, conversationId: 1, mine: true, body: "Hi Anna.", sentAt: "2026-12-07T15:00:00Z" }];

    // Act
    render(<MessageList messages={messages} />);

    // Assert
    expect(screen.getByText("Hi Anna.")).toBeInTheDocument();
  });

  test("Enter sends the trimmed text", async () => {
    // Arrange
    const onSend = vi.fn().mockResolvedValue(null);
    render(<Composer name="Anna Chen" onSend={onSend} />);
    const box = screen.getByRole("textbox", { name: "Message Anna Chen" });

    // Act
    fireEvent.change(box, { target: { value: "  Thursday works.  " } });
    fireEvent.keyDown(box, { key: "Enter" });

    // Assert
    await waitFor(() => expect(onSend).toHaveBeenCalledWith("Thursday works."));
  });
});
