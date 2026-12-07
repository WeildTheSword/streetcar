import { act, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, test, vi } from "vitest";
import { TodaySchedule } from "./TodaySchedule";
import { NOW_TICK_MS } from "@/hooks/useNow";

/* 9:00 AM on Dec 7, 2026, in the browser's local time */
const MORNING = new Date(2026, 11, 7, 9, 0);

const slot = (id, studentName, time, extra = {}) => ({
  id,
  studentId: `s-${id}`,
  studentName,
  initials: "ST",
  time,
  major: "Finance",
  year: "Junior",
  gpa: 3.5,
  track: "Consulting",
  tags: [],
  ...extra,
});

const renderSchedule = (schedule, nextStudentId) =>
  render(
    <MemoryRouter>
      <TodaySchedule schedule={schedule} nextStudentId={nextStudentId} />
    </MemoryRouter>,
  );

describe("TodaySchedule", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  test("shows the next session in full, three more on one line each, and how many more there are", () => {
    // Arrange
    vi.useFakeTimers({ now: MORNING });
    const schedule = [
      slot("a1", "Morgan Thibodaux", "11:30 AM", { track: "Investment Banking", tags: ["Pre-brief ready"] }),
      slot("a2", "Jasmine Okoye", "1:00 PM", { tags: ["Resume review"] }),
      slot("a3", "Diego Ramirez", "2:15 PM"),
      slot("a4", "Alex Park", "3:45 PM"),
      slot("a5", "Riley Boudreaux", "4:30 PM"),
      slot("a6", "Ada Fontenot", "5:00 PM"),
    ];

    // Act
    renderSchedule(schedule, "s-a1");

    // Assert
    const next = screen.getByTestId("schedule-next");
    expect(within(next).getByText("Morgan Thibodaux")).toBeInTheDocument();
    expect(within(next).getByText("Track: Investment Banking")).toBeInTheDocument();
    expect(within(next).getByText("Pre-brief ready")).toBeInTheDocument();
    expect(within(next).getByText("in 2 hr 30 min")).toBeInTheDocument();
    const rows = screen.getAllByTestId("schedule-row");
    expect(rows.map((row) => row.textContent)).toEqual([
      "STJasmine Okoye1:00 PMin 4 hr",
      "STDiego Ramirez2:15 PMin 5 hr 15 min",
      "STAlex Park3:45 PMin 6 hr 45 min",
    ]);
    expect(screen.queryByText("Resume review")).not.toBeInTheDocument();
    expect(screen.queryByText("Riley Boudreaux")).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "+2 more" })).toHaveAttribute(
      "href",
      "/advisor/appointments",
    );
  });

  test("the countdown moves on as time passes, and a finished session gives way to the next", () => {
    // Arrange
    vi.useFakeTimers({ now: new Date(2026, 11, 7, 10, 48) });
    renderSchedule([slot("a1", "Morgan Thibodaux", "11:30 AM"), slot("a2", "Jasmine Okoye", "1:00 PM")]);
    expect(within(screen.getByTestId("schedule-next")).getByText("in 42 min")).toBeInTheDocument();

    // Act
    act(() => {
      vi.advanceTimersByTime(2 * NOW_TICK_MS);
    });
    const afterAMinute = within(screen.getByTestId("schedule-next")).getByText(/^in /).textContent;
    act(() => {
      vi.advanceTimersByTime(41 * 60_000);
    });
    const atTheStart = within(screen.getByTestId("schedule-next")).queryByText("Now") !== null;
    act(() => {
      vi.advanceTimersByTime(30 * 60_000);
    });

    // Assert
    expect(afterAMinute).toBe("in 41 min");
    expect(atTheStart).toBe(true);
    const next = screen.getByTestId("schedule-next");
    expect(within(next).getByText("Jasmine Okoye")).toBeInTheDocument();
    expect(screen.queryByText("Morgan Thibodaux")).not.toBeInTheDocument();
  });

  test("says so when every session today is over", () => {
    // Arrange
    vi.useFakeTimers({ now: new Date(2026, 11, 7, 18, 0) });

    // Act
    renderSchedule([slot("a1", "Morgan Thibodaux", "11:30 AM")]);

    // Assert
    expect(screen.getByText("Today's appointments are all done.")).toBeInTheDocument();
    expect(screen.queryByTestId("schedule-next")).not.toBeInTheDocument();
  });
});
