import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, test, vi } from "vitest";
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
  fireEvent.click(screen.getByRole("button", { name: "Log in" }));
};

describe("LoginPage", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.unstubAllEnvs();
    useAuth.mockReturnValue(auth);
    useStageTransition.mockReturnValue(transition);
  });

  test("renders the phone's log-in card, with Back to the welcome", () => {
    // Arrange + Act
    renderPage();

    // Assert
    expect(screen.getByRole("heading", { name: "Welcome back" })).toBeInTheDocument();
    expect(screen.getByText("Log in to see your path to the job you want.")).toBeInTheDocument();
    expect(screen.getByLabelText("Email")).toHaveAttribute("placeholder", "you@tulane.edu");
    expect(screen.getByLabelText("Password")).toHaveAttribute("type", "password");
    expect(screen.getByRole("button", { name: "Log in" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back" })).toHaveAttribute("href", "/start");
    expect(screen.getByRole("img", { name: "Streetcar" })).toBeInTheDocument();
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

  test("offers Google, the OR rule and the note for someone new when Supabase is configured", () => {
    // Arrange
    vi.stubEnv("VITE_SUPABASE_URL", "https://project.supabase.test");

    // Act
    renderPage();

    // Assert
    expect(screen.getByRole("button", { name: "Continue with Google" })).toBeInTheDocument();
    expect(screen.getByText("OR")).toBeInTheDocument();
    expect(
      screen.getByText("New here? Continue with Google and your account is made for you."),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Apple/ })).not.toBeInTheDocument();
  });

  test("without Supabase there is no Google button and no OR rule", () => {
    // Arrange
    vi.stubEnv("VITE_SUPABASE_URL", "");

    // Act
    renderPage();

    // Assert
    expect(screen.queryByRole("button", { name: "Continue with Google" })).not.toBeInTheDocument();
    expect(screen.queryByText("OR")).not.toBeInTheDocument();
    expect(screen.queryByText(/New here/)).not.toBeInTheDocument();
  });

  test.each([
    ["STUDENT", true, "Opening your path"],
    ["STUDENT", false, "Opening your path"],
    ["ADVISOR", true, "Opening your console"],
    ["ALUMNI", true, "Opening your account"],
  ])("a %s sign-in (onboarded: %s) plays that side's transition", async (role, onboarded, words) => {
    // Arrange
    auth.login.mockResolvedValue({ role, onboarded });
    renderPage();

    // Act
    logIn("someone@tulane.edu", "streetcar");

    // Assert
    await waitFor(() => expect(transition.run).toHaveBeenCalledWith(words, expect.any(Function)));
    expect(auth.login).toHaveBeenCalledWith("someone@tulane.edu", "streetcar");
    expect(auth.logout).not.toHaveBeenCalled();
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
