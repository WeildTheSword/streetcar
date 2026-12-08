import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { SignInForm } from "./SignInForm";
import { useAuth } from "@/auth/useAuth";

vi.mock("@/auth/useAuth");

const auth = { login: vi.fn() };

const renderForm = () =>
  render(
    <MemoryRouter initialEntries={["/sign-in"]}>
      <Routes>
        <Route path="/sign-in" element={<SignInForm onSignedIn={async (open) => open()} />} />
        <Route path="/student" element={<p>Student home</p>} />
        <Route path="/onboarding" element={<p>Onboarding</p>} />
        <Route path="/advisor" element={<p>Advisor home</p>} />
        <Route path="/messages" element={<p>Alum messages</p>} />
        <Route path="/account" element={<p>Alum account</p>} />
      </Routes>
    </MemoryRouter>,
  );

const signIn = () => {
  fireEvent.change(screen.getByLabelText("Email"), { target: { value: "someone@tulane.edu" } });
  fireEvent.change(screen.getByLabelText("Password"), { target: { value: "pw" } });
  fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
};

describe("SignInForm", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    useAuth.mockReturnValue(auth);
  });

  test("renders the email and password fields and the Sign in button", () => {
    // Arrange + Act
    renderForm();

    // Assert
    expect(screen.getByLabelText("Email")).toHaveAttribute("type", "email");
    expect(screen.getByLabelText("Password")).toHaveAttribute("type", "password");
    expect(screen.getByRole("button", { name: "Sign in" })).toBeInTheDocument();
  });

  test.each([
    ["STUDENT", true, "Student home"],
    ["STUDENT", false, "Onboarding"],
    ["ADVISOR", true, "Advisor home"],
    ["ALUMNI", true, "Alum messages"],
  ])("a %s sign-in (onboarded: %s) lands on %s", async (role, onboarded, home) => {
    // Arrange
    auth.login.mockResolvedValue({ role, onboarded });
    renderForm();

    // Act
    signIn();

    // Assert
    expect(await screen.findByText(home)).toBeInTheDocument();
    expect(screen.queryByText("Alum account")).not.toBeInTheDocument();
  });
});
