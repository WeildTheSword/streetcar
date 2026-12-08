import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { SAVE_ERROR, useSchedule } from "./useSchedule";
import { addToSchedule, fetchSchedule } from "@/services/studentService";

vi.mock("@/services/studentService");

const COURSE = { code: "FINE 4170", title: "Financial Modeling", crn: "66626" };

const toggleCourse = async () => {
  const hook = renderHook(() => useSchedule());
  await waitFor(() => expect(hook.result.current.loaded).toBe(true));
  await act(async () => hook.result.current.toggle(COURSE));
  return hook;
};

describe("useSchedule saving", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    fetchSchedule.mockResolvedValue([]);
  });

  test("a full schedule shows the server's own message and undoes the heart", async () => {
    // Arrange
    addToSchedule.mockRejectedValue(Object.assign(new Error("A schedule holds at most 60 courses."), { status: 400 }));

    // Act
    const { result } = await toggleCourse();

    // Assert
    await waitFor(() => expect(result.current.error).toBe("A schedule holds at most 60 courses."));
    expect(result.current.entries).toEqual([]);
  });

  test("a network failure keeps the connection message", async () => {
    // Arrange
    addToSchedule.mockRejectedValue(new Error("Unable to reach the server."));

    // Act
    const { result } = await toggleCourse();

    // Assert
    await waitFor(() => expect(result.current.error).toBe(SAVE_ERROR));
  });
});
