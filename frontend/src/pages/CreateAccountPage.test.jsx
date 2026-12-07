import { act, render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { CreateAccountPage } from "./CreateAccountPage";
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
        <Route path="/" element={<CreateAccountPage />} />
        <Route path="/character" element={<p>Make your character.</p>} />
      </Routes>
    </MemoryRouter>,
  );

const fillDetails = () => {
  fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Alex Rivera" } });
  fireEvent.change(screen.getByLabelText("Email"), { target: { value: "alex@tulane.edu" } });
  fireEvent.click(screen.getByRole("button", { name: "Continue" }));
};

const fillPassword = (password = "streetcar", confirm = password) => {
  fireEvent.change(screen.getByLabelText("Password"), { target: { value: password } });
  fireEvent.change(screen.getByLabelText("Confirm password"), { target: { value: confirm } });
};

const signUp = () => {
  fillDetails();
  fillPassword();
  fireEvent.click(screen.getByRole("button", { name: "Create account" }));
};

describe("CreateAccountPage", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.unstubAllEnvs();
    useAuth.mockReturnValue(auth);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  test("renders the card open on Get started: name and email, Continue waiting on both", () => {
    // Arrange + Act
    renderPage();

    // Assert
    expect(screen.getByRole("tab", { name: "Get started" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByText("Sign up with your email.")).toBeInTheDocument();
    expect(screen.getByLabelText("Name")).toHaveAttribute("placeholder", "Your full name");
    expect(screen.getByLabelText("Email")).toHaveAttribute("placeholder", "you@tulane.edu");
    expect(screen.getByRole("button", { name: "Continue" })).toBeDisabled();
    expect(screen.queryByLabelText("Password")).not.toBeInTheDocument();
    expect(screen.queryByText("How will you be using Streetcar?")).not.toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Streetcar" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Back" })).not.toBeInTheDocument();
  });

  test("offers Google and Apple and says so when Supabase is configured", () => {
    // Arrange
    vi.stubEnv("VITE_SUPABASE_URL", "https://project.supabase.test");

    // Act
    renderPage();

    // Assert
    expect(screen.getByRole("button", { name: "Continue with Google" })).toBeInTheDocument();
    expect(
      screen.getByText("Use your Tulane Google account, or sign up with your email."),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Continue with Apple" })).toBeInTheDocument();
  });

  test("Continue opens the password step, showing who it is for and the FERPA line", () => {
    // Arrange
    renderPage();

    // Act
    fillDetails();

    // Assert
    expect(screen.getByText("Alex Rivera")).toBeInTheDocument();
    expect(screen.getByText("alex@tulane.edu")).toBeInTheDocument();
    expect(screen.getByLabelText("Password")).toBeInTheDocument();
    expect(screen.getByLabelText("Confirm password")).toBeInTheDocument();
    expect(
      screen.getByText("Use at least 8 characters, and type the same password twice."),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Create account" })).toBeDisabled();
    expect(
      screen.getByText(/FERPA School-Official Authorization/),
    ).toBeInTheDocument();
  });

  test("Edit goes back to the name and email, keeping them", () => {
    // Arrange
    renderPage();
    fillDetails();

    // Act
    fireEvent.click(screen.getByRole("button", { name: "Edit name and email" }));

    // Assert
    expect(screen.getByLabelText("Name")).toHaveValue("Alex Rivera");
    expect(screen.getByLabelText("Email")).toHaveValue("alex@tulane.edu");
  });

  test("passwords that differ say so and keep Create account waiting", () => {
    // Arrange
    renderPage();
    fillDetails();

    // Act
    fillPassword("streetcar", "streetcat");

    // Assert
    expect(screen.getByText("Those passwords do not match.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Create account" })).toBeDisabled();
    expect(auth.register).not.toHaveBeenCalled();
  });

  test("a sign-up that signs in sends no role and opens making a character under the turning page", async () => {
    // Arrange
    vi.useFakeTimers({ shouldAdvanceTime: true });
    auth.register.mockResolvedValue({ token: "header.payload.signature", role: "STUDENT" });
    renderPage();

    // Act
    signUp();

    // Assert: making a character opens under a copy of the page, which turns away
    expect(await screen.findByText("Make your character.")).toBeInTheDocument();
    expect(turning()).not.toBeNull();
    await act(() => vi.advanceTimersByTimeAsync(TURN_DONE_MS));
    expect(turning()).toBeNull();
    expect(auth.register).toHaveBeenCalledWith({
      name: "Alex Rivera",
      email: "alex@tulane.edu",
      password: "streetcar",
    });
  });

  test("a sign-up that cannot reach the server says so, not that the email is taken", async () => {
    // Arrange
    auth.register.mockRejectedValue(new NetworkError(new TypeError("Failed to fetch")));
    renderPage();

    // Act
    signUp();

    // Assert
    expect((await screen.findByRole("alert")).textContent).toBe(
      "Streetcar can't reach its server right now. Check your connection and try again.",
    );
    expect(screen.getByRole("button", { name: "Create account" })).toBeEnabled();
  });

  test("a sign-up that must be confirmed by email shows the message and goes nowhere", async () => {
    // Arrange
    auth.register.mockResolvedValue({ message: "Check your email to confirm your account." });
    renderPage();

    // Act
    signUp();

    // Assert
    expect(await screen.findByRole("status")).toHaveTextContent(
      "Check your email to confirm your account.",
    );
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Create account" })).toBeEnabled();
    expect(screen.getByTestId("entry-page")).toHaveAttribute("data-leaving", "false");
  });

  test.each([
    [400, "Use a shorter name or email address."],
    [403, "Confirm your email address, then sign in."],
    [503, "Sign-in is unavailable right now. Please try again."],
  ])("a sign-up answered %i shows the server's message", async (status, message) => {
    // Arrange
    auth.register.mockRejectedValue(new ApiError(status, `Request failed: ${status}`, message));
    renderPage();

    // Act
    signUp();

    // Assert
    expect((await screen.findByRole("alert")).textContent).toBe(message);
    expect(screen.getByTestId("entry-page")).toHaveAttribute("data-leaving", "false");
  });

  test.each([400, 403, 503])("a sign-up answered %i with no message does not blame the email", async (status) => {
    // Arrange
    auth.register.mockRejectedValue(new ApiError(status, `Request failed: ${status}`));
    renderPage();

    // Act
    signUp();

    // Assert
    expect((await screen.findByRole("alert")).textContent).toBe("Something went wrong. Please try again.");
  });

  test("a sign-up answered 409 says the email is registered, whatever the server adds", async () => {
    // Arrange
    auth.register.mockRejectedValue(new ApiError(409, "Request failed: 409", "Conflict"));
    renderPage();

    // Act
    signUp();

    // Assert
    expect((await screen.findByRole("alert")).textContent).toBe(
      "That email is already registered. Try signing in instead.",
    );
  });

  test("a sign-up whose account could not be loaded does not blame the email", async () => {
    // Arrange
    auth.register.mockRejectedValue(new SessionError());
    renderPage();

    // Act
    signUp();

    // Assert
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "We could not load your account. Please sign in again.",
    );
    expect(screen.getByTestId("entry-page")).toHaveAttribute("data-leaving", "false");
  });

  test("the confirm-your-email message does not follow back to the first step", async () => {
    // Arrange
    auth.register.mockResolvedValue({ message: "Check your email to confirm your account." });
    renderPage();
    signUp();
    await screen.findByRole("status");

    // Act
    fireEvent.click(screen.getByRole("button", { name: "Edit name and email" }));
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));

    // Assert
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });
});
