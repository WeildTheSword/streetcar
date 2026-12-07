import { act, render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { LoginPage } from "./LoginPage";
import { ApiError } from "@/services/api";
import { SessionError } from "@/auth/sessionError";
import { useAuth } from "@/auth/useAuth";
import { useStageTransition } from "@/transition/useStageTransition";

vi.mock("@/auth/useAuth");
vi.mock("@/transition/useStageTransition");

const auth = { login: vi.fn(), logout: vi.fn(), register: vi.fn() };
const transition = { run: vi.fn() };

const renderPage = () =>
  render(
    <MemoryRouter>
      <LoginPage />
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
    useStageTransition.mockReturnValue(transition);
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

  test("signed out the page is still and black and white", () => {
    // Arrange + Act
    renderPage();

    // Assert
    expect(screen.getByTestId("entry-page")).toHaveAttribute("data-warm", "false");
    expect(screen.getByTestId("warm-ground")).toHaveStyle({ opacity: "0" });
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
    ["STUDENT", true, "Opening your path"],
    ["STUDENT", false, "Opening your path"],
    ["ADVISOR", true, "Opening your console"],
    ["ALUMNI", true, "Opening your account"],
  ])("a %s sign-in (onboarded: %s) plays that side's transition", async (role, onboarded, words) => {
    // Arrange
    vi.useFakeTimers({ shouldAdvanceTime: true });
    auth.login.mockResolvedValue({ role, onboarded });
    renderPage();

    // Act
    logIn("someone@tulane.edu", "streetcar");
    await waitFor(() => expect(screen.getByTestId("entry-page")).toHaveAttribute("data-warm", "true"));
    await act(() => vi.advanceTimersByTimeAsync(1000));

    // Assert
    await waitFor(() => expect(transition.run).toHaveBeenCalledWith(words, expect.any(Function)));
    expect(auth.login).toHaveBeenCalledWith("someone@tulane.edu", "streetcar");
    expect(auth.logout).not.toHaveBeenCalled();
  });

  test("a sign-in that goes through warms the page up, then plays the transition", async () => {
    // Arrange
    vi.useFakeTimers({ shouldAdvanceTime: true });
    auth.login.mockResolvedValue({ role: "STUDENT", onboarded: true });
    renderPage();

    // Act
    logIn("someone@tulane.edu", "streetcar");

    // Assert: the ground warms, everyone colours in and the crowd walks, before the curtain
    await waitFor(() => expect(screen.getByTestId("warm-ground")).toHaveStyle({ opacity: "1" }));
    for (const colour of screen.getAllByTestId("in-colour")) {
      expect(colour).toHaveStyle({ opacity: "1" });
    }
    for (const crowd of screen.getAllByTestId("walking-crowd")) {
      expect(crowd).not.toHaveClass("entry-crowd--still");
    }
    expect(transition.run).not.toHaveBeenCalled();

    // Act
    await act(() => vi.advanceTimersByTimeAsync(1000));

    // Assert
    await waitFor(() => expect(transition.run).toHaveBeenCalledWith("Opening your path", expect.any(Function)));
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
    expect(transition.run).not.toHaveBeenCalled();
    expect(screen.getByTestId("entry-page")).toHaveAttribute("data-warm", "false");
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
    expect(transition.run).not.toHaveBeenCalled();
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
    expect(transition.run).not.toHaveBeenCalled();
  });
});
