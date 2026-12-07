import { condenseSchedule, formatCountdown, isOver, sameDay, startOf } from "../lib/countdown";

/* a fixed morning, in the phone's local time: 9:00 AM on Dec 7, 2026 */
const NOW = new Date(2026, 11, 7, 9, 0, 0);
const at = (minutesFromNow) => new Date(NOW.getTime() + minutesFromNow * 60_000);

describe("formatCountdown", () => {
  test.each([
    ["30 seconds away", at(0.5), "in 1 min"],
    ["one minute away", at(1), "in 1 min"],
    ["42 minutes away", at(42), "in 42 min"],
    ["59 minutes away", at(59), "in 59 min"],
    ["59 and a half minutes away (rounds up to the hour)", at(59.5), "in 1 hr"],
    ["exactly an hour away", at(60), "in 1 hr"],
    ["an hour and one minute away", at(61), "in 1 hr 1 min"],
    ["an hour and five minutes away", at(65), "in 1 hr 5 min"],
    ["two hours away", at(120), "in 2 hr"],
    ["starting this moment", at(0), "Now"],
    ["started ten minutes ago", at(-10), "Now"],
    ["started 29 minutes ago", at(-29), "Now"],
    ["started 30 minutes ago (the session is over)", at(-30), "Done"],
    ["started two hours ago", at(-120), "Done"],
  ])("%s reads %p", (_case, start, expected) => {
    // Arrange: the start and NOW above

    // Act
    const label = formatCountdown(start, NOW);

    // Assert
    expect(label).toBe(expected);
  });

  test("takes now as milliseconds as well as a Date", () => {
    // Arrange
    const start = at(42);

    // Act
    const label = formatCountdown(start, NOW.getTime());

    // Assert
    expect(label).toBe("in 42 min");
  });

  test("gives nothing without a start", () => {
    // Arrange
    const start = null;

    // Act
    const label = formatCountdown(start, NOW);

    // Assert
    expect(label).toBeNull();
  });
});

describe("startOf", () => {
  test.each([
    ["11:30 AM", 11, 30],
    ["2:00 PM", 14, 0],
    ["12:15 PM", 12, 15],
    ["12:05 AM", 0, 5],
    ["9:45 pm", 21, 45],
  ])("reads the dashboard's %p as that clock time today, in local time", (time, hour, minute) => {
    // Arrange
    const appointment = { time };

    // Act
    const start = startOf(appointment, NOW);

    // Assert
    expect(start).toEqual(new Date(2026, 11, 7, hour, minute));
  });

  test("an ISO startsAt is taken as the exact instant, before any time string", () => {
    // Arrange
    const appointment = { startsAt: "2026-12-07T17:30:00Z", time: "9:00 AM" };

    // Act
    const start = startOf(appointment, NOW);

    // Assert
    expect(start.toISOString()).toBe("2026-12-07T17:30:00.000Z");
  });

  test.each([[{}], [{ time: "soon" }], [{ time: "13:00 PM" }], [{ startsAt: "not a date" }], [null]])(
    "gives null when %p says nothing usable",
    (appointment) => {
      // Arrange: the appointment above

      // Act
      const start = startOf(appointment, NOW);

      // Assert
      expect(start).toBeNull();
    },
  );
});

describe("sameDay and isOver", () => {
  test("sameDay compares calendar days in local time", () => {
    // Arrange
    const lateTonight = new Date(2026, 11, 7, 23, 59);
    const tomorrow = new Date(2026, 11, 8, 0, 1);

    // Act
    const results = [sameDay(lateTonight, NOW), sameDay(tomorrow, NOW)];

    // Assert
    expect(results).toEqual([true, false]);
  });

  test("a session is over 30 minutes after it starts", () => {
    // Arrange
    const starts = [at(-29), at(-30)];

    // Act
    const over = starts.map((s) => isOver(s, NOW));

    // Assert
    expect(over).toEqual([false, true]);
  });
});

describe("condenseSchedule", () => {
  test("without a readable time anywhere, the server's next student is the one marked", () => {
    // Arrange
    const schedule = [
      { id: "a1", studentId: "3", time: "TBD" },
      { id: "a2", studentId: "4", time: "TBD" },
    ];

    // Act
    const { next, rows, more } = condenseSchedule(schedule, "4", NOW);

    // Assert
    expect(next.a.id).toBe("a2");
    expect(rows.map((r) => r.a.id)).toEqual(["a1"]);
    expect(more).toBe(0);
  });

  test("counts the sessions that are over among the ones left for the full schedule", () => {
    // Arrange
    const schedule = ["8:00 AM", "9:30 AM", "10:00 AM", "10:30 AM", "11:00 AM", "11:30 AM"].map((time, i) => ({
      id: `a${i}`,
      studentId: String(i),
      time,
    }));

    // Act
    const { next, rows, more } = condenseSchedule(schedule, null, NOW);

    // Assert
    expect(next.a.time).toBe("9:30 AM");
    expect(rows.map((r) => r.a.time)).toEqual(["10:00 AM", "10:30 AM", "11:00 AM"]);
    expect(more).toBe(2);
  });
});
