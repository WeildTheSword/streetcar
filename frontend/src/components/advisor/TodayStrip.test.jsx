import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { NextMeetingPill, TodayStrip } from "./TodayStrip";
import { startHuddle } from "@/services/huddleService";

vi.mock("@/services/huddleService", () => ({
  fetchHuddle: vi.fn(() => Promise.resolve(null)),
  joinHuddle: vi.fn(),
  leaveHuddle: vi.fn(),
  startHuddle: vi.fn(),
  finishAppointment: vi.fn(),
}));

const at = (hour, minute = 0) => new Date(2026, 11, 7, hour, minute).toISOString();
const NOW = new Date(2026, 11, 7, 10, 48).getTime();

const SESSIONS = [
  { id: 1, studentId: 11, studentName: "Alex Park", startsAt: at(10), done: true },
  { id: 2, studentId: 12, studentName: "Michael Weild", startsAt: at(11, 30), done: false },
  { id: 3, studentId: 13, studentName: "Jasmine Okoye", startsAt: at(14), done: false },
];

const renderStrip = (props = {}) =>
  render(
    <MemoryRouter>
      <TodayStrip sessions={SESSIONS} nextId={2} {...props} />
    </MemoryRouter>,
  );

describe("TodayStrip", () => {
  beforeEach(() => {
    vi.mocked(startHuddle).mockReset();
  });

  test("lists every session today in time order, ticks the done one and highlights the next", () => {
    // Arrange + Act
    renderStrip();

    // Assert
    const rows = within(screen.getByRole("list", { name: "Today's sessions" })).getAllByRole("listitem");
    expect(rows.map((row) => row.getAttribute("data-state"))).toEqual(["done", "next", "later"]);
    expect(within(rows[0]).getByText("10:00 AM")).toBeInTheDocument();
    expect(within(rows[0]).getByText("Done")).toBeInTheDocument();
    expect(within(rows[1]).getByText("Michael Weild")).toBeInTheDocument();
    expect(within(rows[1]).getByText("Next")).toBeInTheDocument();
    expect(within(rows[2]).getByText("2:00 PM")).toBeInTheDocument();
  });

  test("the live session reads In session", () => {
    // Arrange + Act
    renderStrip({ liveId: 2 });

    // Assert
    const live = screen.getAllByRole("listitem")[1];
    expect(live).toHaveAttribute("data-state", "live");
    expect(within(live).getByText("In session")).toBeInTheDocument();
  });

  test("Start huddle on a row starts one with that student and hands it to the page", async () => {
    // Arrange
    const huddle = { appointmentId: 77 };
    vi.mocked(startHuddle).mockResolvedValue(huddle);
    const onStarted = vi.fn();
    renderStrip({ onStarted });

    // Act
    fireEvent.click(within(screen.getAllByRole("listitem")[2]).getByRole("button", { name: "Start huddle" }));

    // Assert
    await vi.waitFor(() => expect(onStarted).toHaveBeenCalledWith(huddle));
    expect(startHuddle).toHaveBeenCalledWith(13);
  });

  test("a refused start shows the server's message inline on that row", async () => {
    // Arrange
    vi.mocked(startHuddle).mockRejectedValue(
      Object.assign(new Error("Conflict"), { status: 409, body: { message: "Finish the session under way first." } }),
    );
    renderStrip();

    // Act
    fireEvent.click(within(screen.getAllByRole("listitem")[1]).getByRole("button", { name: "Start huddle" }));

    // Assert
    expect(await within(screen.getAllByRole("listitem")[1]).findByRole("alert")).toHaveTextContent(
      "Finish the session under way first.",
    );
  });

  test("says so when nothing is booked today", () => {
    // Arrange + Act
    renderStrip({ sessions: [], nextId: null });

    // Assert
    expect(screen.getByText("No sessions booked today.")).toBeInTheDocument();
  });
});

describe("NextMeetingPill", () => {
  const renderPill = (props = {}) =>
    render(
      <MemoryRouter>
        <NextMeetingPill appointment={SESSIONS[1]} now={NOW} {...props} />
      </MemoryRouter>,
    );

  test("names who, when and where, counts down, and offers Message and All sessions", () => {
    // Arrange + Act
    renderPill();

    // Assert
    const pill = screen.getByRole("region", { name: "Your next meeting" });
    expect(within(pill).getByText("Meet Michael at 11:30 AM")).toBeInTheDocument();
    expect(within(pill).getByText("today in Goldring-Woldenberg 340")).toBeInTheDocument();
    expect(within(pill).getByRole("timer", { name: "Starts in 00:42:00" })).toBeInTheDocument();
    expect(within(pill).getByRole("button", { name: "Message Michael" })).toBeInTheDocument();
    expect(within(pill).getByRole("link", { name: "All sessions" })).toHaveAttribute("href", "/advisor?view=sessions");
  });

  test("once the start passes it reads Now", () => {
    // Arrange + Act
    renderPill({ now: new Date(2026, 11, 7, 11, 35).getTime() });

    // Assert
    expect(screen.getByRole("timer", { name: "Under way now" })).toHaveTextContent("Now");
  });
});
