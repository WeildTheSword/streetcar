import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { StartPage } from "./StartPage";
import { useAuth } from "@/auth/useAuth";
import { useStageTransition } from "@/transition/useStageTransition";

vi.mock("@/auth/useAuth");
vi.mock("@/transition/useStageTransition");

const renderAt = (path = "/start") =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/" element={<p>Landing</p>} />
        <Route path="/start" element={<StartPage />} />
        <Route path="/sign-in" element={<p>Sign-in page</p>} />
        <Route path="/create-account" element={<p>Create-account page</p>} />
      </Routes>
    </MemoryRouter>,
  );

describe("StartPage", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    useAuth.mockReturnValue({ session: null, login: vi.fn(), register: vi.fn() });
    useStageTransition.mockReturnValue({ run: vi.fn() });
  });

  test("renders the welcome: the headline, the streetcar and its six, the walkers and the card on signing in", () => {
    // Arrange + Act
    renderAt();

    // Assert
    expect(
      screen.getByRole("heading", { name: "Find your path to the right job" }),
    ).toBeInTheDocument();
    expect(screen.getByText("FIND YOUR PATH")).toBeInTheDocument();
    expect(screen.getByText("RIGHT")).toBeInTheDocument();
    expect(
      screen.getByText("Courses, skills and advisors for Tulane students, in one place."),
    ).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Streetcar" })).toBeInTheDocument();
    expect(screen.getAllByTestId("stopping-walker")).toHaveLength(6);
    /* 22 along a wide window, 9 along a narrow one */
    expect(screen.getAllByTestId("walker")).toHaveLength(31);
    expect(screen.queryByTestId("standing-crowd")).not.toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "I already have an account" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("button", { name: "Sign in" })).toBeInTheDocument();
  });

  test("Get started turns the card to making an account, and back again", () => {
    // Arrange
    renderAt();

    // Act
    fireEvent.click(screen.getByRole("tab", { name: "Get started" }));

    // Assert
    expect(screen.getByLabelText("Name")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Sign in" })).not.toBeInTheDocument();

    // Act
    fireEvent.click(screen.getByRole("tab", { name: "I already have an account" }));

    // Assert
    expect(screen.queryByLabelText("Name")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Sign in" })).toBeInTheDocument();
  });

  test("someone already signed in is sent on to their own side", () => {
    // Arrange
    useAuth.mockReturnValue({ session: { role: "STUDENT", token: "t" } });

    // Act
    renderAt();

    // Assert
    expect(screen.getByText("Landing")).toBeInTheDocument();
  });
});
