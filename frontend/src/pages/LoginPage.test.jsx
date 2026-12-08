import { act, render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { LoginPage } from "./LoginPage";
import { ApiError } from "@/services/api";
import { SessionError } from "@/auth/sessionError";
import { useAuth } from "@/auth/useAuth";
import { NetworkError } from "@/services/httpClient";

vi.mock("@/auth/useAuth");

const auth = { login: vi.fn(), logout: vi.fn(), register: vi.fn() };
/* longer than the page turn (turnOver.js TURN_MS) */
const TURN_DONE_MS = 3000;
/* the copy of the page laid over the next one as it turns, outside the rendered tree */
const turning = () => document.querySelector('[data-testid="page-turn"]');

const renderPage = () =>
  render(
    <MemoryRouter>
      <Routes>
        <Route path="/" element={<LoginPage />} />
        <Route path="/student" element={<p>Student home</p>} />
        <Route path="/onboarding" element={<p>Onboarding</p>} />
        <Route path="/advisor" element={<p>Advisor console</p>} />
        <Route path="/messages" element={<p>Alumni messages</p>} />
      </Routes>
    </MemoryRouter>,
  );

const logIn = (email, password) => {
  fireEvent.change(screen.getByLabelText("Email"), { target: { value: email } });
  fireEvent.change(screen.getByLabelText("Password"), { target: { value: password } });
  fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
};

describe("LoginPage", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.unstubAllEnvs();
    useAuth.mockReturnValue(auth);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  test("renders the sign-in card open on I already have an account, under the streetcar", () => {
    // Arrange + Act
    renderPage();

    // Assert
    expect(screen.getByRole("heading", { name: "Find your path to the right job" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "I already have an account" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tab", { name: "Get started" })).toHaveAttribute("aria-selected", "false");
    expect(screen.getByText("Log in to see your path to the job you want.")).toBeInTheDocument();
    expect(screen.getByLabelText("Email")).toHaveAttribute("placeholder", "you@tulane.edu");
    expect(screen.getByLabelText("Password")).toHaveAttribute("type", "password");
    expect(screen.getByRole("button", { name: "Sign in" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Back" })).not.toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Streetcar" })).toBeInTheDocument();
    expect(screen.getAllByTestId("line-person")).toHaveLength(6);
    expect(screen.getAllByTestId("walking-crowd")).toHaveLength(2);
  });

  test("wider than a phone the page is drawn at 90%, with the pull string measured outside it", () => {
    // Arrange: nothing beyond the signed-out page

    // Act
    renderPage();

    // Assert
    const scaled = screen.getByTestId("entry-card").closest('[class*="min-[576px]:[zoom:0.9]"]');
    expect(scaled).not.toBeNull();
    expect(scaled).not.toContainElement(screen.getByTestId("pull-string"));
    expect(screen.getByTestId("entry-sheet")).toContainElement(scaled);
  });

  test("signed out the page is still and black and white", () => {
    // Arrange + Act
    renderPage();

    // Assert
    expect(screen.getByTestId("entry-page")).toHaveAttribute("data-leaving", "false");
    expect(turning()).toBeNull();
    expect(screen.getByTestId("pull-string")).toBeInTheDocument();
    for (const colour of screen.getAllByTestId("in-colour")) {
      expect(colour).toHaveStyle({ opacity: "0" });
    }
    for (const crowd of screen.getAllByTestId("walking-crowd")) {
      expect(crowd).toHaveClass("entry-crowd--still");
    }
  });

  test("Get started turns the card to making an account", () => {
    // Arrange
    renderPage();

    // Act
    fireEvent.click(screen.getByRole("tab", { name: "Get started" }));

    // Assert
    expect(screen.getByRole("tab", { name: "Get started" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByLabelText("Name")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Continue" })).toBeDisabled();
    expect(screen.queryByRole("button", { name: "Sign in" })).not.toBeInTheDocument();
  });

  test("offers no role chooser and no demo accounts", () => {
    // Arrange + Act
    renderPage();

    // Assert
    expect(screen.queryByText("How will you be using Streetcar?")).not.toBeInTheDocument();
    expect(screen.queryByText(/demo account/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Password is/)).not.toBeInTheDocument();
    expect(screen.queryByText("Morgan A. Thibodaux")).not.toBeInTheDocument();
    expect(screen.queryByText("Bill Hudlow")).not.toBeInTheDocument();
    expect(screen.queryByText("Sarah Kim")).not.toBeInTheDocument();
  });

  test("offers Google, Apple and the OR rule when Supabase is configured", () => {
    // Arrange
    vi.stubEnv("VITE_SUPABASE_URL", "https://project.supabase.test");

    // Act
    renderPage();

    // Assert
    expect(screen.getByRole("button", { name: "Continue with Google" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Continue with Apple" })).toBeInTheDocument();
    expect(screen.getByText("OR")).toBeInTheDocument();
  });

  test("an Apple sign-in Supabase refuses shows its message in the card", async () => {
    // Arrange
    vi.stubEnv("VITE_SUPABASE_URL", "https://project.supabase.test");
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        type: "cors",
        ok: false,
        status: 400,
        json: () => Promise.resolve({ msg: "Unsupported provider: provider is not enabled" }),
      }),
    );
    renderPage();

    // Act
    fireEvent.click(screen.getByRole("button", { name: "Continue with Apple" }));

    // Assert
    expect(await screen.findByRole("alert")).toHaveTextContent("Unsupported provider: provider is not enabled");
    vi.unstubAllGlobals();
  });

  test("without Supabase there is no Google or Apple button and no OR rule", () => {
    // Arrange
    vi.stubEnv("VITE_SUPABASE_URL", "");

    // Act
    renderPage();

    // Assert
    expect(screen.queryByRole("button", { name: "Continue with Google" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Continue with Apple" })).not.toBeInTheDocument();
    expect(screen.queryByText("OR")).not.toBeInTheDocument();
  });

  test.each([
    ["STUDENT", true, "Student home"],
    ["STUDENT", false, "Onboarding"],
    ["ADVISOR", true, "Advisor console"],
    ["ALUMNI", true, "Alumni messages"],
  ])("a %s sign-in (onboarded: %s) opens that side under the turning page", async (role, onboarded, home) => {
    // Arrange
    vi.useFakeTimers({ shouldAdvanceTime: true });
    auth.login.mockResolvedValue({ role, onboarded });
    renderPage();

    // Act
    logIn("someone@tulane.edu", "streetcar");

    // Assert
    expect(await screen.findByText(home)).toBeInTheDocument();
    await act(() => vi.advanceTimersByTimeAsync(TURN_DONE_MS));
    expect(auth.login).toHaveBeenCalledWith("someone@tulane.edu", "streetcar");
    expect(auth.logout).not.toHaveBeenCalled();
  });

  test("a sign-in that goes through opens the account under a copy of the page, which then turns away", async () => {
    // Arrange
    vi.useFakeTimers({ shouldAdvanceTime: true });
    auth.login.mockResolvedValue({ role: "STUDENT", onboarded: true });
    renderPage();

    // Act
    logIn("someone@tulane.edu", "streetcar");

    // Assert: the next page is really there, under a copy of this one, which keeps what was typed
    expect(await screen.findByText("Student home")).toBeInTheDocument();
    expect(turning()).toHaveTextContent("FIND YOUR");
    expect(turning().querySelector("input").value).toBe("someone@tulane.edu");

    // Act
    await act(() => vi.advanceTimersByTimeAsync(TURN_DONE_MS));

    // Assert
    expect(turning()).toBeNull();
    expect(screen.getByText("Student home")).toBeInTheDocument();
  });

  test("a rejected sign-in says so and goes nowhere", async () => {
    // Arrange
    auth.login.mockRejectedValue(Object.assign(new Error("Request failed: 401"), { status: 401 }));
    renderPage();

    // Act
    logIn("morgan@tulane.edu", "wrong");

    // Assert
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "That email and password combination is not recognized.",
    );
    expect(auth.login).toHaveBeenCalledWith("morgan@tulane.edu", "wrong");
    expect(screen.getByTestId("entry-page")).toHaveAttribute("data-leaving", "false");
  });

  test.each([
    [400, "That email or password was not accepted."],
    [403, "Confirm your email address, then sign in."],
    [503, "Sign-in is unavailable right now. Please try again."],
  ])("a sign-in answered %i shows the server's message", async (status, message) => {
    // Arrange
    auth.login.mockRejectedValue(new ApiError(status, `Request failed: ${status}`, message));
    renderPage();

    // Act
    logIn("morgan@tulane.edu", "streetcar");

    // Assert
    expect((await screen.findByRole("alert")).textContent).toBe(message);
    expect(screen.getByTestId("entry-page")).toHaveAttribute("data-leaving", "false");
  });

  test("a sign-in that cannot reach the server says so, not that the password is wrong", async () => {
    // Arrange
    auth.login.mockRejectedValue(new NetworkError(new TypeError("Failed to fetch")));
    renderPage();

    // Act
    logIn("morgan@tulane.edu", "streetcar");

    // Assert
    expect((await screen.findByRole("alert")).textContent).toBe(
      "Streetcar can't reach its server right now. Check your connection and try again.",
    );
    expect(screen.getByTestId("entry-page")).toHaveAttribute("data-leaving", "false");
  });

  test("a sign-in answered 401 says it is not recognized, whatever the server adds", async () => {
    // Arrange
    auth.login.mockRejectedValue(new ApiError(401, "Request failed: 401", "Unauthorized"));
    renderPage();

    // Act
    logIn("morgan@tulane.edu", "wrong");

    // Assert
    expect((await screen.findByRole("alert")).textContent).toBe(
      "That email and password combination is not recognized.",
    );
  });

  test("a sign-in whose account could not be loaded does not blame the password", async () => {
    // Arrange
    auth.login.mockRejectedValue(new SessionError());
    renderPage();

    // Act
    logIn("morgan@tulane.edu", "streetcar");

    // Assert
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "We could not load your account. Please sign in again.",
    );
    expect(screen.getByTestId("entry-page")).toHaveAttribute("data-leaving", "false");
  });
});
