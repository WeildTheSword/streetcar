import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { StartPage } from "./StartPage";
import { useAuth } from "@/auth/useAuth";

vi.mock("@/auth/useAuth");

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
    useAuth.mockReturnValue({ session: null });
  });

  test("renders the phone's welcome: the headline, the streetcar and the two ways on", () => {
    // Arrange + Act
    renderAt();

    // Assert
    expect(
      screen.getByRole("heading", { name: "Find your path to the right job" }),
    ).toBeInTheDocument();
    expect(screen.getByText("FIND YOUR PATH")).toBeInTheDocument();
    expect(screen.getByText("RIGHT")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Streetcar" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Get started" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "I already have an account" })).toBeInTheDocument();
    expect(
      screen.getByText("Courses, skills and advisors for Tulane students, in one place."),
    ).toBeInTheDocument();
  });

  test("I already have an account opens the log-in page", () => {
    // Arrange
    renderAt();

    // Act
    fireEvent.click(screen.getByRole("link", { name: "I already have an account" }));

    // Assert
    expect(screen.getByText("Sign-in page")).toBeInTheDocument();
  });

  test("Get started opens the create-account page", () => {
    // Arrange
    renderAt();

    // Act
    fireEvent.click(screen.getByRole("link", { name: "Get started" }));

    // Assert
    expect(screen.getByText("Create-account page")).toBeInTheDocument();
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
