import { act, render, screen, waitFor } from "@testing-library/react-native";
import { router } from "expo-router";
import * as SecureStore from "expo-secure-store";
import * as WebBrowser from "expo-web-browser";
import { PREFLIGHT_TIMEOUT_MS, authorizeUrl, tokensFromRedirect } from "../lib/googleSignIn";
import { SessionProvider, useSession } from "../lib/session";
import { STUDENT, json, mockApi, renderApp, savedSession } from "../testing/renderApp";

// The browser is native code; each test says how the trip to the provider ends.
jest.mock("expo-web-browser", () => ({
  openAuthSessionAsync: jest.fn(),
  maybeCompleteAuthSession: jest.fn(),
}));

// Jest has no app manifest to read the scheme from, so the way back is built
// here the way a development build builds it.
jest.mock("expo-linking", () => ({
  ...jest.requireActual("expo-linking"),
  createURL: (path) => `streetcar://${path}`,
}));

const { token: _studentToken, ...ME } = STUDENT;

// The redirect every test's sign-in names, and the preflight that asks Supabase
// about it first, keyed the way mockApi expects.
const REDIRECT = "streetcar://auth/callback";
const PREFLIGHT = (provider = "google") => `GET ${authorizeUrl(REDIRECT, provider)}`;

/** Renders the session provider alone and hands back its live context value. */
async function renderSession() {
  const current = {};
  function Probe() {
    Object.assign(current, useSession());
    return null;
  }
  await render(
    <SessionProvider>
      <Probe />
    </SessionProvider>,
  );
  await waitFor(() => expect(current.restoring).toBe(false));
  return current;
}

describe("reading what Supabase sends back", () => {
  test("a fragment with an access token gives the token", () => {
    // Arrange
    const url = "streetcar://auth/callback#access_token=abc.def&refresh_token=r1&token_type=bearer";

    // Act
    const result = tokensFromRedirect(url);

    // Assert
    expect(result).toEqual({ accessToken: "abc.def" });
  });

  test("an error in the query gives its description", () => {
    // Arrange
    const url = "streetcar://auth/callback?error=access_denied&error_description=The+user+said+no";

    // Act
    const result = tokensFromRedirect(url);

    // Assert
    expect(result).toEqual({ error: "The user said no" });
  });

  test("a provider Supabase has switched off comes back as an error", () => {
    // Arrange
    const url =
      "streetcar://auth/callback#error=validation_failed&error_description=Unsupported+provider%3A+provider+is+not+enabled";

    // Act
    const result = tokensFromRedirect(url);

    // Assert
    expect(result).toEqual({ error: "Unsupported provider: provider is not enabled" });
  });

  test("an address with nothing in it is an error, not a sign-in", () => {
    // Arrange
    const url = "streetcar://auth/callback";

    // Act
    const result = tokensFromRedirect(url);

    // Assert
    expect(result.accessToken).toBeUndefined();
    expect(result.error).toMatch(/did not go through/);
  });
});

describe("the Supabase address", () => {
  test("the authorize page asks for Google and names the way back", () => {
    // Arrange
    process.env.EXPO_PUBLIC_SUPABASE_URL = "https://project.supabase.co/";
    let module;
    jest.isolateModules(() => {
      module = require("../lib/googleSignIn");
    });

    // Act
    const url = new URL(module.authorizeUrl("streetcar://auth/callback"));

    // Assert
    expect(module.GOOGLE_SIGN_IN_ENABLED).toBe(true);
    expect(`${url.origin}${url.pathname}`).toBe("https://project.supabase.co/auth/v1/authorize");
    expect(url.searchParams.get("provider")).toBe("google");
    expect(url.searchParams.get("redirect_to")).toBe("streetcar://auth/callback");
    delete process.env.EXPO_PUBLIC_SUPABASE_URL;
  });

  test("the authorize page names whichever provider it is given", () => {
    // Arrange
    process.env.EXPO_PUBLIC_SUPABASE_URL = "https://project.supabase.co";
    let module;
    jest.isolateModules(() => {
      module = require("../lib/googleSignIn");
    });

    // Act
    const url = new URL(module.authorizeUrl("streetcar://auth/callback", "apple"));

    // Assert
    expect(module.APPLE_SIGN_IN_ENABLED).toBe(true);
    expect(url.searchParams.get("provider")).toBe("apple");
    delete process.env.EXPO_PUBLIC_SUPABASE_URL;
  });

  test("without a Supabase address neither button is offered", () => {
    // Arrange
    delete process.env.EXPO_PUBLIC_SUPABASE_URL;
    let module;

    // Act
    jest.isolateModules(() => {
      module = require("../lib/googleSignIn");
    });

    // Assert
    expect(module.GOOGLE_SIGN_IN_ENABLED).toBe(false);
    expect(module.APPLE_SIGN_IN_ENABLED).toBe(false);
  });
});

describe("signing in with Google", () => {
  // Every test starts signed out, with no trip to the browser on record.
  beforeEach(async () => {
    WebBrowser.openAuthSessionAsync.mockReset();
    await SecureStore.deleteItemAsync("streetcar.session");
  });

  test("a successful trip saves the session the API describes", async () => {
    // Arrange
    WebBrowser.openAuthSessionAsync.mockResolvedValue({
      type: "success",
      url: "streetcar://auth/callback#access_token=google-token&token_type=bearer",
    });
    const fetch = mockApi({ "GET /auth/me": json(ME) });
    const session = await renderSession();

    // Act
    let signedIn;
    await act(async () => {
      signedIn = await session.signInWithGoogle();
    });

    // Assert
    expect(signedIn).toBe(true);
    const me = fetch.mock.calls.find(([url]) => url.endsWith("/auth/me"));
    expect(me[1].headers.Authorization).toBe("Bearer google-token");
    expect(await savedSession()).toEqual({ ...ME, token: "google-token", signInMethod: "google" });
    expect(session.session).toEqual({ ...ME, token: "google-token", signInMethod: "google" });
    const [authorize, redirect] = WebBrowser.openAuthSessionAsync.mock.calls[0];
    expect(authorize).toContain("provider=google");
    expect(authorize).toContain(encodeURIComponent(redirect));
    expect(redirect).toMatch(/auth\/callback$/);
  });

  test("closing the browser returns false and signs nobody in", async () => {
    // Arrange
    WebBrowser.openAuthSessionAsync.mockResolvedValue({ type: "cancel" });
    const fetch = mockApi({});
    const session = await renderSession();

    // Act
    let signedIn;
    await act(async () => {
      signedIn = await session.signInWithGoogle();
    });

    // Assert
    expect(signedIn).toBe(false);
    expect(fetch.mock.calls.some(([url]) => url.endsWith("/auth/me"))).toBe(false);
    expect(session.session).toBeNull();
    expect(await savedSession()).toBeNull();
  });

  test("an error from Supabase is thrown as a plain message", async () => {
    // Arrange
    WebBrowser.openAuthSessionAsync.mockResolvedValue({
      type: "success",
      url: "streetcar://auth/callback#error=server_error&error_description=Something+broke",
    });
    mockApi({});
    const session = await renderSession();

    // Act
    const attempt = act(() => session.signInWithGoogle());

    // Assert
    await expect(attempt).rejects.toThrow("Something broke");
    expect(await savedSession()).toBeNull();
  });

  test("Apple, not yet switched on in Supabase, says so before the browser opens", async () => {
    // Arrange: Supabase answers a switched-off provider with a 400, never a redirect
    jest.spyOn(globalThis, "fetch").mockImplementation(async (url) => {
      if (!url.includes("/auth/v1/authorize")) throw new Error(`Unexpected request: ${url}`);
      return json({ code: 400, msg: "Unsupported provider: provider is not enabled" }, 400);
    });
    const session = await renderSession();

    // Act
    const attempt = act(() => session.signInWithProvider("apple"));

    // Assert
    await expect(attempt).rejects.toThrow("Apple sign-in is not set up yet.");
    expect(globalThis.fetch.mock.calls[0][0]).toContain("provider=apple");
    expect(WebBrowser.openAuthSessionAsync).not.toHaveBeenCalled();
    expect(await savedSession()).toBeNull();
  });

  test("an error that comes back in the redirect is still put plainly", async () => {
    // Arrange
    WebBrowser.openAuthSessionAsync.mockResolvedValue({
      type: "success",
      url: "streetcar://auth/callback#error=validation_failed&error_description=Unsupported+provider%3A+provider+is+not+enabled",
    });
    mockApi({});
    const session = await renderSession();

    // Act
    const attempt = act(() => session.signInWithProvider("apple"));

    // Assert
    await expect(attempt).rejects.toThrow("Apple sign-in is not set up yet.");
    expect(await savedSession()).toBeNull();
  });

  test("a 401 from /auth/me after a good redirect signs nobody in", async () => {
    // Arrange
    WebBrowser.openAuthSessionAsync.mockResolvedValue({
      type: "success",
      url: `${REDIRECT}#access_token=stale-token&token_type=bearer`,
    });
    mockApi({
      [PREFLIGHT()]: json({}, 302),
      "GET /auth/me": json({ message: "That token is not valid." }, 401),
    });
    const session = await renderSession();

    // Act
    const attempt = act(() => session.signInWithGoogle());

    // Assert
    await expect(attempt).rejects.toThrow("That token is not valid.");
    expect(session.session).toBeNull();
    expect(await savedSession()).toBeNull();
  });

  test("a 302 from the preflight means go ahead: the browser opens and sign-in completes", async () => {
    // Arrange: a provider that is switched on answers with its redirect, not followed
    WebBrowser.openAuthSessionAsync.mockResolvedValue({
      type: "success",
      url: `${REDIRECT}#access_token=google-token&token_type=bearer`,
    });
    const fetch = mockApi({ [PREFLIGHT()]: json({}, 302), "GET /auth/me": json(ME) });
    const session = await renderSession();

    // Act
    let signedIn;
    await act(async () => {
      signedIn = await session.signInWithGoogle();
    });

    // Assert
    const preflight = fetch.mock.calls.find(([url]) => url.includes("/auth/v1/authorize"));
    expect(preflight[1].redirect).toBe("manual");
    expect(WebBrowser.openAuthSessionAsync).toHaveBeenCalledTimes(1);
    expect(signedIn).toBe(true);
    expect(session.session).toEqual({ ...ME, token: "google-token", signInMethod: "google" });
    expect(await savedSession()).toEqual({ ...ME, token: "google-token", signInMethod: "google" });
  });

  test("a preflight that never answers is dropped and the browser opens anyway", async () => {
    // Arrange: the preflight hangs until its signal is aborted, as a real fetch would
    WebBrowser.openAuthSessionAsync.mockResolvedValue({
      type: "success",
      url: `${REDIRECT}#access_token=google-token&token_type=bearer`,
    });
    let preflightSignal;
    const fetch = mockApi({
      [PREFLIGHT()]: () => new Promise(() => {}),
      "GET /auth/me": json(ME),
    });
    const routed = fetch.getMockImplementation();
    fetch.mockImplementation((url, options) => {
      if (!url.includes("/auth/v1/authorize")) return routed(url, options);
      preflightSignal = options.signal;
      return new Promise((_, reject) => {
        options.signal.addEventListener("abort", () => reject(new Error("Aborted")));
      });
    });
    const session = await renderSession();
    jest.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });

    // Act
    let signedIn;
    try {
      await act(async () => {
        const pending = session.signInWithGoogle();
        jest.advanceTimersByTime(PREFLIGHT_TIMEOUT_MS);
        signedIn = await pending;
      });
    } finally {
      jest.useRealTimers();
    }

    // Assert
    expect(preflightSignal.aborted).toBe(true);
    expect(WebBrowser.openAuthSessionAsync).toHaveBeenCalledTimes(1);
    expect(signedIn).toBe(true);
    expect(await savedSession()).toEqual({ ...ME, token: "google-token", signInMethod: "google" });
  });
});

describe("the auth/callback route", () => {
  test("opened over the sign-in screen, it steps back to it", async () => {
    // Arrange
    await renderApp({ url: "/sign-in" });
    expect(screen).toHavePathname("/sign-in");

    // Act: the deep link Android also delivers lands on top of sign-in
    await act(async () => {
      router.push("/auth/callback");
    });

    // Assert
    await waitFor(() => expect(screen).toHavePathname("/sign-in"));
  });

  test("opened on a cold start, with nothing behind it, it goes to the start", async () => {
    // Arrange and Act
    await renderApp({ url: "/auth/callback" });

    // Assert: the start sends a signed-out user on to the welcome
    await waitFor(() => expect(screen).toHavePathname("/start"));
  });
});
