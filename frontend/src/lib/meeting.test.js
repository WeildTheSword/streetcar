import { describe, expect, test } from "vitest";
import { conflicts, formatTime, parseMeeting } from "./meeting";

describe("parseMeeting", () => {
  test("reads days and a range with one am/pm at the end", () => {
    // Arrange
    const text = "MW 3:30-4:45 pm";

    // Act
    const slot = parseMeeting(text);

    // Assert
    expect(slot).toEqual({ days: ["M", "W"], start: 15 * 60 + 30, end: 16 * 60 + 45 });
  });

  test("reads morning ranges and three-day patterns", () => {
    // Arrange / Act
    const tr = parseMeeting("TR 9:30-10:45 am");
    const mwf = parseMeeting("MWF 10:00-10:50 am");

    // Assert
    expect(tr).toEqual({ days: ["T", "R"], start: 570, end: 645 });
    expect(mwf).toEqual({ days: ["M", "W", "F"], start: 600, end: 650 });
  });

  test("a range that crosses noon keeps the start in the morning", () => {
    // Arrange / Act
    const slot = parseMeeting("TR 11:00-12:15 pm");

    // Assert
    expect(slot).toEqual({ days: ["T", "R"], start: 660, end: 735 });
  });

  test("an old time with no end gets 50 minutes for MWF-style and 75 for TR-style", () => {
    // Arrange / Act
    const mw = parseMeeting("MWF 10:00");
    const tr = parseMeeting("TR 9:30");
    const w = parseMeeting("W 14:00");

    // Assert
    expect(mw.end - mw.start).toBe(50);
    expect(tr).toEqual({ days: ["T", "R"], start: 570, end: 645 });
    expect(w).toEqual({ days: ["W"], start: 840, end: 915 });
  });

  test("returns null for text that is not a meeting time", () => {
    // Arrange / Act / Assert
    expect(parseMeeting("Arranged")).toBeNull();
    expect(parseMeeting("")).toBeNull();
    expect(parseMeeting(undefined)).toBeNull();
  });
});

describe("conflicts", () => {
  test("pairs courses that overlap on a shared day", () => {
    // Arrange
    const courses = [
      { code: "A", meeting: "MW 3:30-4:45 pm" },
      { code: "B", meeting: "MW 4:00-5:15 pm" },
      { code: "C", meeting: "TR 4:00-5:15 pm" },
      { code: "D", meeting: "MW 4:45-6:00 pm" },
    ];

    // Act
    const pairs = conflicts(courses);

    // Assert
    expect(pairs).toEqual([
      ["A", "B"],
      ["B", "D"],
    ]);
  });

  test("ignores courses whose time cannot be read", () => {
    // Arrange / Act / Assert
    expect(conflicts([{ code: "A", meeting: "TBA" }, { code: "B", meeting: "TBA" }])).toEqual([]);
  });
});

describe("formatTime", () => {
  test("writes minutes since midnight as a clock time", () => {
    // Arrange / Act / Assert
    expect(formatTime(15 * 60 + 30)).toBe("3:30 pm");
    expect(formatTime(9 * 60)).toBe("9:00 am");
    expect(formatTime(12 * 60)).toBe("12:00 pm");
    expect(formatTime(0)).toBe("12:00 am");
  });
});
