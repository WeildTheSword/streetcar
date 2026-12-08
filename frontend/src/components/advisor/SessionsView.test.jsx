import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, test, vi } from "vitest";
import { SessionsView, TodayTabs } from "./SessionsView";

const at = (month, day, hour, minute = 0) => new Date(2026, month, day, hour, minute).toISOString();
const NOW = new Date(2026, 11, 7, 10, 48).getTime();

const APPOINTMENTS = [
  { id: 1, studentId: 11, studentName: "Alex Park", startsAt: at(11, 7, 10), tags: ["Stripe product sense prep"], notes: "Ran the product sense drill.", endedAt: at(11, 7, 10, 40) },
  { id: 2, studentId: 12, studentName: "Michael Weild", startsAt: at(11, 7, 11, 30), tags: ["Goldman Round 2 prep", "Resume review"], notes: null, endedAt: null },
  { id: 4, studentId: 11, studentName: "Alex Park", startsAt: at(11, 8, 15, 45), tags: ["Mock product interview"], notes: null, endedAt: null },
  { id: 0, studentId: 12, studentName: "Michael Weild", startsAt: at(10, 4, 11), tags: ["Resume review"], notes: "Tightened the summary.", endedAt: at(10, 4, 11, 40) },
];

const PERFORMANCE = {
  students: 4, appointmentsTotal: 18, upcoming: 5, completed: 13, thisWeek: 5, studentsSeen: 3, coveragePercent: 75,
  weeks: [
    { weekStart: "2026-11-30", appointments: 3 },
    { weekStart: "2026-12-07", appointments: 5 },
    { weekStart: "2026-12-14", appointments: 1 },
  ],
};

const STUDENTS = [
  { id: 11, name: "Alex Park" },
  { id: 12, name: "Michael Weild" },
];

const renderView = (props = {}) =>
  render(
    <MemoryRouter>
      <SessionsView
        appointments={APPOINTMENTS}
        students={STUDENTS}
        performance={PERFORMANCE}
        now={NOW}
        onBook={vi.fn()}
        onCancel={vi.fn()}
        {...props}
      />
    </MemoryRouter>,
  );

describe("SessionsView", () => {
  test("shows the tiles, the booked list by day with tags, past notes and the sessions by week", () => {
    // Arrange + Act
    renderView();

    // Assert
    expect(screen.getByText("Sessions this term")).toBeInTheDocument();
    expect(screen.getByText("18")).toBeInTheDocument();
    expect(screen.getByText("13 completed")).toBeInTheDocument();
    expect(screen.getByText("Upcoming")).toBeInTheDocument();
    expect(screen.getByText("This week")).toBeInTheDocument();
    expect(screen.getByText("75%")).toBeInTheDocument();
    expect(screen.getByText("3 of 4 students seen")).toBeInTheDocument();

    const booked = screen.getByRole("region", { name: "Booked" });
    const days = within(booked).getAllByRole("group").map((group) => group.getAttribute("aria-label"));
    expect(days).toEqual(["Today, Mon Dec 7", "Tue Dec 8", "Past sessions"]);
    const today = within(booked).getByRole("group", { name: "Today, Mon Dec 7" });
    const [done, upcoming] = within(today).getAllByRole("listitem");
    expect(within(done).getByText("Done")).toBeInTheDocument();
    expect(within(done).getByText("Ran the product sense drill.")).toBeInTheDocument();
    expect(within(upcoming).getByText("Goldman Round 2 prep")).toBeInTheDocument();
    expect(within(upcoming).getByRole("button", { name: "Cancel" })).toBeInTheDocument();
    const past = within(booked).getByRole("group", { name: "Past sessions" });
    expect(within(past).getByText("Tightened the summary.")).toBeInTheDocument();

    const weeks = screen.getByRole("region", { name: "Sessions by week" });
    expect(within(weeks).getByText("Five back, this week, two ahead")).toBeInTheDocument();
    expect(within(weeks).getByText("Week of Nov 30")).toBeInTheDocument();
    expect(within(weeks).getByText("This week · Dec 7")).toBeInTheDocument();
  });

  test("Cancel asks Confirm cancel or Keep, and Confirm cancel cancels that session", () => {
    // Arrange
    const onCancel = vi.fn();
    renderView({ onCancel });
    const row = within(screen.getByRole("group", { name: "Tue Dec 8" })).getByRole("listitem");

    // Act
    fireEvent.click(within(row).getByRole("button", { name: "Cancel" }));
    fireEvent.click(within(row).getByRole("button", { name: "Keep" }));
    fireEvent.click(within(row).getByRole("button", { name: "Cancel" }));
    fireEvent.click(within(row).getByRole("button", { name: "Confirm cancel" }));

    // Assert
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onCancel).toHaveBeenCalledWith(4);
  });

  test("Book session sends the student, the time as an instant and the tags; the new row reads Just booked", async () => {
    // Arrange
    const onBook = vi.fn().mockResolvedValue(undefined);
    const view = renderView({ onBook });

    // Act
    fireEvent.change(screen.getByLabelText("Student"), { target: { value: "12" } });
    fireEvent.change(screen.getByLabelText("Date and time"), { target: { value: "2026-12-14T11:30" } });
    fireEvent.change(screen.getByLabelText("Tags"), { target: { value: "Mock technical screen" } });
    fireEvent.click(screen.getByRole("button", { name: "Book session" }));

    // Assert
    await vi.waitFor(() =>
      expect(onBook).toHaveBeenCalledWith({
        studentId: 12,
        startsAt: new Date(2026, 11, 14, 11, 30).toISOString(),
        tags: "Mock technical screen",
      }),
    );
    view.rerender(
      <MemoryRouter>
        <SessionsView
          appointments={[...APPOINTMENTS, { id: 9, studentId: 12, studentName: "Michael Weild", startsAt: at(11, 14, 11, 30), tags: ["Mock technical screen"], notes: null, endedAt: null }]}
          students={STUDENTS}
          performance={PERFORMANCE}
          now={NOW}
          justBookedId={9}
          onBook={onBook}
          onCancel={vi.fn()}
        />
      </MemoryRouter>,
    );
    expect(within(screen.getByRole("group", { name: "Mon Dec 14" })).getByText("Just booked")).toBeInTheDocument();
  });

  test("booking without a student asks for one and sends nothing", () => {
    // Arrange
    const onBook = vi.fn();
    renderView({ onBook });

    // Act
    fireEvent.click(screen.getByRole("button", { name: "Book session" }));

    // Assert
    expect(screen.getByRole("alert")).toHaveTextContent("Choose a student and a date and time.");
    expect(onBook).not.toHaveBeenCalled();
  });
});

describe("TodayTabs", () => {
  test("links Today, Sessions and Activity and marks the one open", () => {
    // Arrange + Act
    render(
      <MemoryRouter>
        <TodayTabs active="sessions" />
      </MemoryRouter>,
    );

    // Assert
    expect(screen.getByRole("link", { name: "Today" })).toHaveAttribute("href", "/advisor");
    expect(screen.getByRole("link", { name: "Sessions" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Activity" })).toHaveAttribute("href", "/advisor?view=activity");
  });
});
