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

const renderAs = (roleTitle) => {
  render(
    <MemoryRouter>
      <LoginPage />
    </MemoryRouter>,
  );
  // The role name also appears in the chooser's footnote, so take the card button.
  const card = screen
    .getAllByText(roleTitle)
    .map((element) => element.closest("button"))
    .find(Boolean);
  fireEvent.click(card);
};

const fillSignUpForm = () => {
  fireEvent.change(screen.getByLabelText("Full name"), { target: { value: "Alex Rivera" } });
  fireEvent.change(screen.getByLabelText("Tulane email"), { target: { value: "alex@tulane.edu" } });
  fireEvent.change(screen.getByLabelText("Password"), { target: { value: "streetcar" } });
  fireEvent.change(screen.getByLabelText("Confirm"), { target: { value: "streetcar" } });
};

describe("LoginPage", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.unstubAllEnvs();
    useAuth.mockReturnValue(auth);
    useStageTransition.mockReturnValue(transition);
  });

  test("opens on the sign-up form for the chosen role", () => {
    // Arrange
    renderAs("Student");

    // Act — nothing to act on; this checks what rendered
    // Assert
    expect(screen.getByText("Student sign up")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Create your account" })).toBeInTheDocument();
    expect(
      screen.getByText("Takes a moment. Streetcar builds the rest from your record."),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Create account" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Not a student?" })).toBeInTheDocument();
  });

  test("the advisor door opens on sign-in, with no way to make an advisor account", () => {
    // Arrange
    renderAs("Advisor");

    // Act: nothing to act on; this checks what rendered
    // Assert
    expect(screen.getByRole("heading", { name: "Welcome back" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Need an account? Create one" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Create account" })).toBeNull();
  });

  test("switching between sign-up and sign-in changes the heading and the button", () => {
    // Arrange
    renderAs("Student");

    // Act
    fireEvent.click(screen.getByRole("button", { name: "Already have an account? Sign in" }));

    // Assert
    expect(screen.getByText("Student sign in")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Welcome back" })).toBeInTheDocument();
    expect(screen.getByText("Use your Tulane credentials to continue.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Sign in" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Not a student?" })).toBeInTheDocument();

    // Act
    fireEvent.click(screen.getByRole("button", { name: "Need an account? Create one" }));

    // Assert
    expect(screen.getByRole("heading", { name: "Create your account" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Create account" })).toBeInTheDocument();
  });

  test("signing in with the other role's account names the mismatch", async () => {
    // Arrange
    auth.login.mockResolvedValue({ role: "STUDENT", onboarded: true });
    renderAs("Advisor");
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "morgan@tulane.edu" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "streetcar" } });

    // Act
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));

    // Assert
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "That is a student account. Choose Student, or use advisor credentials.",
    );
    expect(auth.logout).toHaveBeenCalledTimes(1);
    expect(transition.run).not.toHaveBeenCalled();
  });

  test("a rejected sign-in says so and goes nowhere", async () => {
    // Arrange
    auth.login.mockRejectedValue(Object.assign(new Error("Request failed: 401"), { status: 401 }));
    renderAs("Student");
    fireEvent.click(screen.getByRole("button", { name: "Already have an account? Sign in" }));
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "morgan@tulane.edu" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "wrong" } });

    // Act
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));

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
    renderAs("Student");
    fireEvent.click(screen.getByRole("button", { name: "Already have an account? Sign in" }));
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "morgan@tulane.edu" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "streetcar" } });

    // Act
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));

    // Assert
    expect((await screen.findByRole("alert")).textContent).toBe(message);
    expect(transition.run).not.toHaveBeenCalled();
  });

  test.each([
    [400, "Use a shorter name or email address."],
    [403, "Confirm your email address, then sign in."],
    [503, "Sign-in is unavailable right now. Please try again."],
  ])("a sign-up answered %i shows the server's message", async (status, message) => {
    // Arrange
    auth.register.mockRejectedValue(new ApiError(status, `Request failed: ${status}`, message));
    renderAs("Student");
    fillSignUpForm();

    // Act
    fireEvent.click(screen.getByRole("button", { name: "Create account" }));

    // Assert
    expect((await screen.findByRole("alert")).textContent).toBe(message);
    expect(transition.run).not.toHaveBeenCalled();
  });

  test.each([400, 403, 503])("a sign-up answered %i with no message does not blame the email", async (status) => {
    // Arrange
    auth.register.mockRejectedValue(new ApiError(status, `Request failed: ${status}`));
    renderAs("Student");
    fillSignUpForm();

    // Act
    fireEvent.click(screen.getByRole("button", { name: "Create account" }));

    // Assert
    expect((await screen.findByRole("alert")).textContent).toBe("Something went wrong. Please try again.");
  });

  test("a sign-up answered 409 says the email is registered, whatever the server adds", async () => {
    // Arrange
    auth.register.mockRejectedValue(new ApiError(409, "Request failed: 409", "Conflict"));
    renderAs("Student");
    fillSignUpForm();

    // Act
    fireEvent.click(screen.getByRole("button", { name: "Create account" }));

    // Assert
    expect((await screen.findByRole("alert")).textContent).toBe(
      "That email is already registered. Try signing in instead.",
    );
  });

  test("a sign-in answered 401 says it is not recognized, whatever the server adds", async () => {
    // Arrange
    auth.login.mockRejectedValue(new ApiError(401, "Request failed: 401", "Unauthorized"));
    renderAs("Student");
    fireEvent.click(screen.getByRole("button", { name: "Already have an account? Sign in" }));
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "morgan@tulane.edu" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "wrong" } });

    // Act
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));

    // Assert
    expect((await screen.findByRole("alert")).textContent).toBe(
      "That email and password combination is not recognized.",
    );
  });

  test("a sign-in whose account could not be loaded does not blame the password", async () => {
    // Arrange
    auth.login.mockRejectedValue(new SessionError());
    renderAs("Student");
    fireEvent.click(screen.getByRole("button", { name: "Already have an account? Sign in" }));
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "morgan@tulane.edu" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "streetcar" } });

    // Act
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));

    // Assert
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "We could not load your account. Please sign in again.",
    );
    expect(transition.run).not.toHaveBeenCalled();
  });

  test("a sign-up whose account could not be loaded does not blame the email", async () => {
    // Arrange
    auth.register.mockRejectedValue(new SessionError());
    renderAs("Student");
    fillSignUpForm();

    // Act
    fireEvent.click(screen.getByRole("button", { name: "Create account" }));

    // Assert
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "We could not load your account. Please sign in again.",
    );
    expect(transition.run).not.toHaveBeenCalled();
  });

  test("a sign-up that must be confirmed by email shows the message and goes nowhere", async () => {
    // Arrange
    auth.register.mockResolvedValue({ message: "Check your email to confirm your account." });
    renderAs("Student");
    fillSignUpForm();

    // Act
    fireEvent.click(screen.getByRole("button", { name: "Create account" }));

    // Assert
    expect(await screen.findByRole("status")).toHaveTextContent(
      "Check your email to confirm your account.",
    );
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Create account" })).toBeEnabled();
    expect(transition.run).not.toHaveBeenCalled();
  });

  test("the confirm-your-email message does not follow into another mode", async () => {
    // Arrange
    auth.register.mockResolvedValue({ message: "Check your email to confirm your account." });
    renderAs("Student");
    fillSignUpForm();
    fireEvent.click(screen.getByRole("button", { name: "Create account" }));
    await screen.findByRole("status");

    // Act
    fireEvent.click(screen.getByRole("button", { name: "Already have an account? Sign in" }));
    fireEvent.click(screen.getByRole("button", { name: "Need an account? Create one" }));

    // Assert
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  test("a sign-up that signs in plays the role's transition", async () => {
    // Arrange
    auth.register.mockResolvedValue({ token: "header.payload.signature", role: "STUDENT" });
    renderAs("Student");
    fillSignUpForm();

    // Act
    fireEvent.click(screen.getByRole("button", { name: "Create account" }));

    // Assert
    await waitFor(() =>
      expect(transition.run).toHaveBeenCalledWith("Setting up your account", expect.any(Function)),
    );
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  test("a matching sign-in plays the role's transition", async () => {
    // Arrange
    auth.login.mockResolvedValue({ role: "ADVISOR", onboarded: true });
    renderAs("Advisor");
    fireEvent.change(screen.getByLabelText("Email"), {
      target: { value: "bill.hudlow@tulane.edu" },
    });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "streetcar" } });

    // Act
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));

    // Assert
    await waitFor(() =>
      expect(transition.run).toHaveBeenCalledWith("Opening your console", expect.any(Function)),
    );
  });

  test.each(["Student", "Advisor", "Alumni"])("the %s door offers Google when Supabase is configured", (door) => {
    // Arrange
    vi.stubEnv("VITE_SUPABASE_URL", "https://project.supabase.test");

    // Act
    renderAs(door);

    // Assert
    expect(screen.getByRole("button", { name: "Continue with Google" })).toBeInTheDocument();
  });

  test("the alumni door opens straight on sign-in, with no sign-up offered", () => {
    // Arrange
    renderAs("Alumni");

    // Act — nothing to act on; this checks what rendered
    // Assert
    expect(screen.getByText("Alumni sign in")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Sign in" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Need an account? Create one" })).not.toBeInTheDocument();
    expect(screen.queryByText("Sarah Kim")).not.toBeInTheDocument();
    expect(screen.queryByText(/Demo account/)).not.toBeInTheDocument();
  });

  test("no sign-in door offers a demo account or its password", () => {
    // Arrange
    renderAs("Student");

    // Act: the student door opens on sign-up, so switch to sign-in
    fireEvent.click(screen.getByRole("button", { name: "Already have an account? Sign in" }));

    // Assert
    expect(screen.queryByText("Demo account")).not.toBeInTheDocument();
    expect(screen.queryByText("streetcar")).not.toBeInTheDocument();
  });

  test("an alumni sign-in plays the alumni transition", async () => {
    // Arrange
    auth.login.mockResolvedValue({ role: "ALUMNI", onboarded: true });
    renderAs("Alumni");
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "sarah.goldberg@alumni.tulane.edu" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "streetcar" } });

    // Act
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));

    // Assert
    await waitFor(() =>
      expect(transition.run).toHaveBeenCalledWith("Opening your account", expect.any(Function)),
    );
    expect(auth.login).toHaveBeenCalledWith("sarah.goldberg@alumni.tulane.edu", "streetcar");
  });
});
