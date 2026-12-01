import { StrictMode } from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { AuthCallbackPage } from "./AuthCallbackPage";
import { AuthProvider } from "@/auth/AuthProvider";
import { leaveGoogleMarker, takeGoogleMarker } from "@/auth/googleMarker";
import { useAuth } from "@/auth/useAuth";
import { resetConnectionStatus } from "@/services/connectionStatus";
import { API_URL, request, setAuthToken } from "@/services/httpClient";

const TOKEN = "header.payload.signature";
const GOOD_FRAGMENT = `#access_token=${TOKEN}&expires_in=3600&refresh_token=refresh&token_type=bearer`;
const PROFILE = {
  role: "ALUMNI",
  profileId: null,
  displayName: "Sarah Kim",
  initials: "SK",
  subtitle: "Alumni",
  onboarded: true,
};

const storedSession = () => JSON.parse(sessionStorage.getItem("streetcar.session"));

function Home() {
  const { session } = useAuth();
  return <p>{session ? `Home of ${session.displayName}` : "Home of nobody"}</p>;
}

// StrictMode, as in main.jsx, so every effect runs twice.
const renderAt = async (url) => {
  window.history.replaceState(null, "", url);
  await act(async () =>
    render(
      <StrictMode>
        <AuthProvider>
          <BrowserRouter>
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/sign-in" element={<p>Sign-in page</p>} />
              <Route path="/auth/callback" element={<AuthCallbackPage />} />
            </Routes>
          </BrowserRouter>
        </AuthProvider>
      </StrictMode>,
    ),
  );
};

describe("AuthCallbackPage", () => {
  let fetchMock;

  const answer = (status, body = {}) =>
    fetchMock.mockResolvedValue({ ok: status < 300, status, json: () => Promise.resolve(body) });

  const expectNobodySignedIn = async () => {
    expect(storedSession()).toBeNull();
    answer(200, []);
    await request("/courses");
    expect(fetchMock.mock.lastCall[1].headers).toBeUndefined();
  };

  beforeEach(() => {
    sessionStorage.clear();
    setAuthToken(null);
    fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    answer(200, PROFILE);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    window.history.replaceState(null, "", "/");
    act(() => resetConnectionStatus());
  });

  test("renders a waiting message while the API is asked who the token is for", async () => {
    // Arrange
    leaveGoogleMarker();
    fetchMock.mockReturnValue(new Promise(() => {}));

    // Act
    await renderAt(`/auth/callback${GOOD_FRAGMENT}`);

    // Assert
    expect(screen.getByRole("heading", { name: "Finishing your sign-in" })).toBeInTheDocument();
    expect(storedSession()).toBeNull();
  });

  test("signs in with the token, once, and goes on to the app", async () => {
    // Arrange
    leaveGoogleMarker();

    // Act
    await renderAt(`/auth/callback${GOOD_FRAGMENT}`);

    // Assert
    expect(await screen.findByText("Home of Sarah Kim")).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledExactlyOnceWith(
      `${API_URL}/auth/me`,
      expect.objectContaining({ headers: { Authorization: `Bearer ${TOKEN}` } }),
    );
    expect(storedSession()).toEqual({ ...PROFILE, token: TOKEN });
    expect(takeGoogleMarker()).toBe(false);
  });

  test("clears the fragment before it touches storage or the API", async () => {
    // Arrange
    leaveGoogleMarker();
    const seen = [];
    const note = (what) => seen.push([what, window.location.href.includes(TOKEN)]);
    const realGet = Storage.prototype.getItem;
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(function get(key) {
      if (key === "streetcar.google-sign-in") note("marker");
      return realGet.call(this, key);
    });
    fetchMock.mockImplementation(() => {
      note("fetch");
      return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(PROFILE) });
    });

    // Act
    await renderAt(`/auth/callback${GOOD_FRAGMENT}`);

    // Assert
    expect(seen).toEqual([["marker", false], ["fetch", false]]);
  });

  test("the token is not left in the history entry for the Back button", async () => {
    // Arrange
    leaveGoogleMarker();
    const entries = window.history.length;

    // Act
    await renderAt(`/auth/callback${GOOD_FRAGMENT}`);

    // Assert
    expect(await screen.findByText("Home of Sarah Kim")).toBeInTheDocument();
    expect(window.history.length).toBe(entries);
  });

  test("refuses a token when this tab never pressed the button", async () => {
    // Arrange: no marker

    // Act
    await renderAt(`/auth/callback${GOOD_FRAGMENT}`);

    // Assert
    expect(screen.getByRole("alert")).toHaveTextContent(
      "This sign-in was not started from here, so nobody was signed in. Please start again.",
    );
    expect(window.location.href).toBe(`${window.location.origin}/auth/callback`);
    expect(fetchMock).not.toHaveBeenCalled();
    await expectNobodySignedIn();
  });

  test("a refused token ends the session that was already open", async () => {
    // Arrange
    sessionStorage.setItem("streetcar.session", JSON.stringify({ ...PROFILE, token: "old" }));

    // Act
    await renderAt(`/auth/callback${GOOD_FRAGMENT}`);

    // Assert
    expect(screen.getByRole("alert")).toBeInTheDocument();
    await expectNobodySignedIn();
  });

  test.each([
    ["an error in the fragment", "#error=access_denied&error_description=Call+555-0100"],
    ["an error alongside a token", `#error=server_error&access_token=${TOKEN}`],
    ["an error in the query", "?error=server_error"],
    ["no fragment at all", ""],
    ["an empty token", "#access_token="],
  ])("%s is reported without calling the API, and uses up the marker", async (_, suffix) => {
    // Arrange
    leaveGoogleMarker();

    // Act
    await renderAt(`/auth/callback${suffix}`);

    // Assert
    expect(screen.getByRole("alert")).toHaveTextContent("Google sign-in did not go through. Please try again.");
    expect(screen.queryByText(/555-0100/)).not.toBeInTheDocument();
    expect(window.location.href).toBe(`${window.location.origin}/auth/callback`);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(takeGoogleMarker()).toBe(false);
    await expectNobodySignedIn();
  });

  test.each([
    ["rejected token", TOKEN],
    ["token dressed as an offline label", "demo-bill-hudlow"],
  ])("a %s is reported and leaves nothing behind", async (_, token) => {
    // Arrange
    leaveGoogleMarker();
    answer(401);

    // Act
    await renderAt(`/auth/callback#access_token=${token}`);

    // Assert
    expect(screen.getByRole("alert")).toHaveTextContent("We could not load your account. Please sign in again.");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(window.location.href).toBe(`${window.location.origin}/auth/callback`);
    expect(takeGoogleMarker()).toBe(false);
    await expectNobodySignedIn();
  });

  test("an unreachable API signs nobody in", async () => {
    // Arrange
    leaveGoogleMarker();
    fetchMock.mockRejectedValue(new TypeError("Failed to fetch"));

    // Act
    await renderAt(`/auth/callback${GOOD_FRAGMENT}`);

    // Assert
    expect(screen.getByRole("alert")).toBeInTheDocument();
    await expectNobodySignedIn();
  });

  test("the error's link goes back to sign-in", async () => {
    // Arrange
    await renderAt("/auth/callback#error=access_denied");

    // Act
    fireEvent.click(screen.getByRole("link", { name: "Back to sign in" }));

    // Assert
    expect(screen.getByText("Sign-in page")).toBeInTheDocument();
  });
});
