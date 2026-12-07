import { describe, expect, test } from "vitest";
import { countdownDigits, dayLabel, firstNameOf, nextMeeting } from "./advisingMeeting";

const NOW = new Date(2026, 11, 7, 9, 0).getTime();
const at = (day, hour, minute = 0) => new Date(2026, 11, day, hour, minute);

describe("advisingMeeting", () => {
  test("the next meeting is the soonest that is not over, and none when all are", () => {
    // Arrange
    const list = [
      { id: 1, startsAt: at(7, 8, 0).toISOString() },
      { id: 2, startsAt: at(9, 10).toISOString() },
      { id: 3, startsAt: at(7, 8, 45).toISOString() },
    ];

    // Act
    const next = nextMeeting(list, NOW);
    const none = nextMeeting([list[0]], NOW);

    // Assert: 8:45 began 15 minutes ago and is still running
    expect(next.appointment.id).toBe(3);
    expect(none).toBeNull();
    expect(nextMeeting(undefined, NOW)).toBeNull();
  });

  test("the countdown is HH:MM:SS, may run past 99 hours, and is null once begun", () => {
    // Arrange / Act / Assert
    expect(countdownDigits(at(7, 11, 30), NOW - 8_000)).toBe("02:30:08");
    expect(countdownDigits(at(12, 9), NOW)).toBe("120:00:00");
    expect(countdownDigits(at(7, 9), NOW)).toBeNull();
  });

  test("the day reads today, tomorrow, or the weekday and date", () => {
    // Arrange / Act / Assert
    expect(dayLabel(at(7, 23), NOW)).toBe("today");
    expect(dayLabel(at(8, 0, 30), NOW)).toBe("tomorrow");
    expect(dayLabel(at(9, 10), NOW)).toBe("Wednesday, December 9");
  });

  test("the first name is the name's first word", () => {
    // Arrange / Act / Assert
    expect(firstNameOf("Bill Hudlow")).toBe("Bill");
    expect(firstNameOf("")).toBe("your advisor");
  });
});
