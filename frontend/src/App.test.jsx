import { StrictMode } from "react";
import { act, render, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import App from "./App";
import { leaveGoogleMarker } from "@/auth/googleMarker";
import { resetConnectionStatus } from "@/services/connectionStatus";
import { API_URL, setAuthToken } from "@/services/httpClient";

const renderAt = async (url) => {
  window.history.replaceState(null, "", url);
  await act(async () => render(<StrictMode><App /></StrictMode>));
};

// Only /auth/me answers. The pages behind it are told 500, and render their own error.
const serveProfile = (profile) =>
  vi.stubGlobal("fetch", vi.fn((url) => {
    const known = url === `${API_URL}/auth/me`;
    return Promise.resolve({
      ok: known,
      status: known ? 200 : 500,
      json: () => Promise.resolve(known ? profile : {}),
    });
  }));

describe("App", () => {
  beforeEach(() => {
    sessionStorage.clear();
    setAuthToken(null);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    window.history.replaceState(null, "", "/");
    act(() => resetConnectionStatus());
  });

  test("sends someone who is not signed in to the welcome", async () => {
    // Arrange
    serveProfile({});

    // Act
    await renderAt("/");

    // Assert
    expect(window.location.pathname).toBe("/start");
    expect(document.querySelector("h1")?.getAttribute("aria-label")).toBe(
      "Find your path to the right job",
    );
  });

  test("renders the callback to someone who is not signed in", async () => {
    // Arrange
    serveProfile({});

    // Act
    await renderAt("/auth/callback#error=access_denied");

    // Assert
    expect(window.location.pathname).toBe("/auth/callback");
    expect(document.querySelector("[role=alert]")).not.toBeNull();
  });

  test.each([
    ["STUDENT", true, "/student"],
    ["STUDENT", false, "/onboarding"],
    ["ADVISOR", true, "/advisor"],
    ["ALUMNI", true, "/account"],
  ])("a Google sign-in as %s (onboarded: %s) lands on %s", async (role, onboarded, home) => {
    // Arrange
    leaveGoogleMarker();
    serveProfile({ role, onboarded, profileId: "someone", displayName: "Alex Rivera", initials: "AR", subtitle: "" });

    // Act
    await renderAt("/auth/callback#access_token=header.payload.signature");

    // Assert
    await waitFor(() => expect(window.location.pathname).toBe(home));
  });
});
