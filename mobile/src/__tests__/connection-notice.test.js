import { act, render, screen } from "@testing-library/react-native";
import { ConnectionNotice } from "../components/ConnectionNotice";
import {
  FIRST_PROBE_MS,
  PROBE_EVERY_MS,
  SLOW_PROBE_MS,
  resetConnectionStatus,
} from "../lib/connection";

beforeEach(() => {
  jest.useFakeTimers();
  resetConnectionStatus();
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

const wait = (ms) => act(async () => jest.advanceTimersByTime(ms));

describe("the connection notice", () => {
  test("shows nothing while the server answers, even with a 401", async () => {
    // Arrange
    jest.spyOn(globalThis, "fetch").mockResolvedValue({ ok: false, status: 401 });
    await render(<ConnectionNotice />);

    // Act
    await wait(FIRST_PROBE_MS + 10);

    // Assert
    expect(fetch).toHaveBeenCalledWith("http://api.test/courses", expect.any(Object));
    expect(screen.queryByRole("alert")).not.toBeOnTheScreen();
  });

  test("says the server could not be reached, and clears when it is back", async () => {
    // Arrange
    jest.spyOn(globalThis, "fetch").mockRejectedValueOnce(new Error("offline")).mockResolvedValue({ ok: true, status: 200 });
    await render(<ConnectionNotice />);

    // Act
    await wait(FIRST_PROBE_MS + 10);

    // Assert
    expect(screen.getByRole("alert")).toHaveTextContent(/could not be reached/);

    // Act
    await wait(PROBE_EVERY_MS + 10);

    // Assert
    expect(screen.queryByRole("alert")).not.toBeOnTheScreen();
  });

  test("says the server is waking when a probe runs slow", async () => {
    // Arrange
    jest.spyOn(globalThis, "fetch").mockImplementation(() => new Promise(() => {}));
    await render(<ConnectionNotice />);

    // Act
    await wait(FIRST_PROBE_MS + SLOW_PROBE_MS + 10);

    // Assert
    expect(screen.getByRole("alert")).toHaveTextContent(/Starting the server.*three minutes/);
  });
});
