import { describe, expect, test } from "vitest";
import { formatCountdown, startOf } from "./countdown";

/* 9:00 AM on Dec 7, 2026, in the browser's local time */
const NOW = new Date(2026, 11, 7, 9, 0);
const at = (minutesFromNow) => new Date(NOW.getTime() + minutesFromNow * 60_000);

describe("formatCountdown", () => {
  test.each([
    [at(0.5), "in 1 min"],
    [at(59), "in 59 min"],
    [at(59.5), "in 1 hr"],
    [at(60), "in 1 hr"],
    [at(65), "in 1 hr 5 min"],
    [at(0), "Now"],
    [at(-29), "Now"],
    [at(-30), "Done"],
  ])("a session starting at %s reads %s", (start, expected) => {
    // Arrange: the start and NOW above

    // Act
    const label = formatCountdown(start, NOW);

    // Assert
    expect(label).toBe(expected);
  });
});

describe("startOf", () => {
  test("reads the dashboard's 11:30 AM as that clock time today, in local time", () => {
    // Arrange
    const appointment = { time: "11:30 AM" };

    // Act
    const start = startOf(appointment, NOW);

    // Assert
    expect(start).toEqual(new Date(2026, 11, 7, 11, 30));
  });
});
