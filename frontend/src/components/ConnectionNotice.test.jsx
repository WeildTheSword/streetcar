import { act, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, test, vi } from "vitest";
import { ConnectionNotice } from "./ConnectionNotice";
import { fetchStudent } from "@/services/api";
import { request } from "@/services/httpClient";
import {
  SLOW_REQUEST_MS,
  resetConnectionStatus,
} from "@/services/connectionStatus";

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  act(() => resetConnectionStatus());
});

describe("ConnectionNotice", () => {
  test("renders nothing while the connection is live and quick", () => {
    // Arrange + Act
    render(<ConnectionNotice />);

    // Assert
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  test("says the app is showing sample data when the backend is unreachable", async () => {
    // Arrange
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
    render(<ConnectionNotice />);

    // Act
    await act(() => fetchStudent("morgan-thibodaux"));

    // Assert
    expect(screen.getByRole("status")).toHaveTextContent(
      "Showing sample data: the server could not be reached.",
    );
  });

  test("shows a waking message during a slow request and clears it when the response arrives", async () => {
    // Arrange
    vi.useFakeTimers();
    let respond;
    vi.stubGlobal(
      "fetch",
      vi.fn(() => new Promise((resolve) => (respond = resolve))),
    );
    render(<ConnectionNotice />);
    const pending = request("/courses");

    // Act
    act(() => vi.advanceTimersByTime(SLOW_REQUEST_MS));
    const whileWaiting = screen.getByRole("status").textContent;
    await act(async () => {
      respond({ ok: true, status: 200, json: () => Promise.resolve([]) });
      await pending;
    });

    // Assert
    expect(whileWaiting).toBe("Starting the server. After a quiet spell this can take up to three minutes, and the page will carry on by itself.");
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });
});
