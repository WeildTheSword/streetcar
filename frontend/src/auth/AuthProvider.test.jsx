import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { AuthProvider } from "./AuthProvider";
import { useAuth } from "./useAuth";
import { resetConnectionStatus } from "@/services/connectionStatus";
import { API_URL, request, setAuthToken } from "@/services/httpClient";

// Supabase's own "role" claim, which is never one of ours.
const SUPABASE_JWT = ["e30", btoa(JSON.stringify({ sub: "2", role: "authenticated" })).replace(/=+$/, ""), "sig"].join(".");

const ADVISOR_PROFILE = {
  role: "ADVISOR",
  profileId: "bill-hudlow",
  displayName: "Bill Hudlow",
  initials: "BH",
  subtitle: "Freeman · Consultant",
  onboarded: true,
};

function Probe() {
  const { session, login, loginWithToken, register, logout } = useAuth();
  const report = (attempt) => attempt.catch(() => {});
  return (
    <div>
      <p data-testid="role">{session ? session.role : "signed out"}</p>
      <button onClick={() => report(login("bill.hudlow@tulane.edu", "streetcar"))}>Sign in</button>
      <button onClick={() => report(register({ name: "Bill Hudlow", email: "b@tulane.edu", password: "streetcar", role: "ADVISOR" }))}>
        Sign up
      </button>
      <button onClick={() => report(loginWithToken(SUPABASE_JWT))}>Use a token</button>
      <button onClick={() => report(loginWithToken("demo-bill-hudlow"))}>Use a demo label</button>
      <button onClick={logout}>Sign out</button>
    </div>
  );
}

const storedSession = () => JSON.parse(sessionStorage.getItem("streetcar.session"));
const click = (name) => act(async () => fireEvent.click(screen.getByRole("button", { name })));

describe("AuthProvider", () => {
  let fetchMock;

  // Answers each path with its [status, body]; anything else gets an empty list.
  const serve = (answers) =>
    fetchMock.mockImplementation((url) => {
      const [status, body] = answers[url.replace(API_URL, "")] ?? [200, []];
      return Promise.resolve({ ok: status < 300, status, json: () => Promise.resolve(body) });
    });
  const callsTo = (path) => fetchMock.mock.calls.filter(([url]) => url === `${API_URL}${path}`);
  const headersOfNextCall = async () => {
    await request("/courses");
    return fetchMock.mock.lastCall[1].headers;
  };
  const renderProbe = () =>
    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    );

  beforeEach(() => {
    sessionStorage.clear();
    setAuthToken(null);
    fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    serve({});
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    act(() => resetConnectionStatus());
  });

  test("renders signed out when nothing is stored", () => {
    // Arrange + Act
    renderProbe();

    // Assert
    expect(screen.getByTestId("role")).toHaveTextContent("signed out");
  });

  test.each(["Sign in", "Sign up"])("%s keeps the token, and the role and profile /auth/me returns", async (button) => {
    // Arrange: the sign-in response disagrees with /auth/me, to show which one wins
    const answer = [200, { token: SUPABASE_JWT, role: "STUDENT", profileId: "morgan-thibodaux" }];
    serve({ "/auth/login": answer, "/auth/signup": answer, "/auth/me": [200, ADVISOR_PROFILE] });
    renderProbe();

    // Act
    await click(button);

    // Assert
    expect(screen.getByTestId("role")).toHaveTextContent("ADVISOR");
    expect(storedSession()).toEqual({ ...ADVISOR_PROFILE, token: SUPABASE_JWT });
    expect(callsTo("/auth/me")[0][1].headers).toEqual({ Authorization: `Bearer ${SUPABASE_JWT}` });
  });

  test("the token is sent until sign-out", async () => {
    // Arrange
    serve({ "/auth/login": [200, { token: SUPABASE_JWT }], "/auth/me": [200, ADVISOR_PROFILE] });
    renderProbe();
    await click("Sign in");

    // Act
    const signedIn = await headersOfNextCall();
    await click("Sign out");
    const signedOut = await headersOfNextCall();

    // Assert
    expect(signedIn).toEqual({ Authorization: `Bearer ${SUPABASE_JWT}` });
    expect(signedOut).toBeUndefined();
    expect(screen.getByTestId("role")).toHaveTextContent("signed out");
    expect(storedSession()).toBeNull();
  });

  test("a token from a redirect signs in as whoever /auth/me says it is", async () => {
    // Arrange
    serve({ "/auth/me": [200, { ...ADVISOR_PROFILE, role: "ALUMNI" }] });
    renderProbe();

    // Act
    await click("Use a token");

    // Assert
    expect(screen.getByTestId("role")).toHaveTextContent("ALUMNI");
    expect(storedSession().token).toBe(SUPABASE_JWT);
  });

  test.each([
    ["Sign in", [401, { message: "Please sign in to continue." }]],
    ["Sign up", [500, {}]],
    ["Use a token", [401, {}]],
    ["Use a demo label", [401, {}]],
  ])("%s leaves nobody signed in when /auth/me fails", async (button, failure) => {
    // Arrange: someone was already signed in, which must not outlive the failure
    sessionStorage.setItem("streetcar.session", JSON.stringify({ ...ADVISOR_PROFILE, token: "old" }));
    const answer = [200, { token: SUPABASE_JWT, ...ADVISOR_PROFILE }];
    serve({ "/auth/login": answer, "/auth/signup": answer, "/auth/me": failure });
    renderProbe();

    // Act
    await click(button);

    // Assert
    expect(callsTo("/auth/me")).toHaveLength(1);
    expect(screen.getByTestId("role")).toHaveTextContent("signed out");
    expect(storedSession()).toBeNull();
    expect(await headersOfNextCall()).toBeUndefined();
  });

  test.each(["Sign in", "Sign up"])("%s offline keeps the fixture's role and never asks /auth/me", async (button) => {
    // Arrange
    fetchMock.mockRejectedValue(new TypeError("Failed to fetch"));
    renderProbe();

    // Act
    await click(button);

    // Assert
    expect(screen.getByTestId("role")).toHaveTextContent("ADVISOR");
    expect(storedSession().token).toBe("demo-bill-hudlow");
    expect(callsTo("/auth/me")).toHaveLength(0);
  });

  test("a sign-up that must be confirmed by email signs nobody in and never asks /auth/me", async () => {
    // Arrange
    serve({ "/auth/signup": [202, { message: "Check your email." }] });
    renderProbe();

    // Act
    await click("Sign up");

    // Assert
    expect(callsTo("/auth/signup")).toHaveLength(1);
    expect(callsTo("/auth/me")).toHaveLength(0);
    expect(screen.getByTestId("role")).toHaveTextContent("signed out");
    expect(storedSession()).toBeNull();
    expect(await headersOfNextCall()).toBeUndefined();
  });

  test("a stored session's token is sent again after a reload", async () => {
    // Arrange
    sessionStorage.setItem("streetcar.session", JSON.stringify({ ...ADVISOR_PROFILE, token: SUPABASE_JWT }));

    // Act
    renderProbe();
    const headers = await headersOfNextCall();

    // Assert
    expect(screen.getByTestId("role")).toHaveTextContent("ADVISOR");
    expect(headers).toEqual({ Authorization: `Bearer ${SUPABASE_JWT}` });
  });
});
