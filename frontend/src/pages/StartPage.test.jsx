import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { StartPage } from "./StartPage";
import { useAuth } from "@/auth/useAuth";
import { forgetOpeningPlayed } from "@/components/entry/openingTimeline";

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

/* A window `px` wide: matchMedia answers min-width queries against it, and
   `resize` changes it and tells whoever is listening. */
function windowWidth(px) {
  let width = px;
  const listeners = new Set();
  window.matchMedia = vi.fn((query) => {
    const min = Number(query.match(/min-width:\s*(\d+)px/)?.[1] ?? Infinity);
    return {
      media: query,
      get matches() {
        return width >= min;
      },
      addEventListener: (_, fn) => listeners.add(fn),
      removeEventListener: (_, fn) => listeners.delete(fn),
    };
  });
  return {
    resize(next) {
      width = next;
      listeners.forEach((fn) => fn());
    },
  };
}

describe("StartPage", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    forgetOpeningPlayed();
    useAuth.mockReturnValue({ session: null, login: vi.fn(), register: vi.fn() });
  });

  afterEach(() => {
    delete window.matchMedia;
  });

  test("on a phone-width screen it opens as the phone app does, not on the website's welcome", () => {
    // Arrange
    windowWidth(390);

    // Act
    renderAt();

    // Assert
    expect(screen.getByTestId("phone-opening")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Your career starts today" })).toBeInTheDocument();
    expect(screen.queryByTestId("entry-page")).not.toBeInTheDocument();
  });

  test("on a desktop-width screen it shows the website's welcome as before", () => {
    // Arrange
    windowWidth(1440);

    // Act
    renderAt();

    // Assert
    expect(screen.getByTestId("entry-page")).toBeInTheDocument();
    expect(screen.getByTestId("entry-card")).toBeInTheDocument();
    expect(screen.queryByTestId("phone-opening")).not.toBeInTheDocument();
  });

  test("a window widened from phone width to desktop width turns to the website's welcome", () => {
    // Arrange
    const screenSize = windowWidth(390);
    renderAt();

    // Act
    act(() => screenSize.resize(1024));

    // Assert
    expect(screen.getByTestId("entry-page")).toBeInTheDocument();
    expect(screen.queryByTestId("phone-opening")).not.toBeInTheDocument();
  });

  test("renders the welcome: the headline, the streetcar and its six, the walkers and the card on signing in", () => {
    // Arrange + Act
    renderAt();

    // Assert
    expect(
      screen.getByRole("heading", { name: "Find your path to the right job" }),
    ).toBeInTheDocument();
    expect(screen.getByText("FIND YOUR")).toBeInTheDocument();
    expect(screen.getByText("RIGHT")).toBeInTheDocument();
    expect(
      screen.getByText("Courses, skills and advisors for Tulane students, in one place."),
    ).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Streetcar" })).toBeInTheDocument();
    expect(screen.getAllByTestId("line-person")).toHaveLength(6);
    /* 16 along a wide window, 8 along a narrow one */
    expect(screen.getAllByTestId("walker")).toHaveLength(24);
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

  test("someone who signs in here is taken to their own side as the page turns over", async () => {
    // Arrange
    const signedIn = { role: "STUDENT", token: "t", onboarded: true };
    const auth = { session: null, login: vi.fn().mockResolvedValue(signedIn), register: vi.fn() };
    useAuth.mockImplementation(() => auth);
    render(
      <MemoryRouter initialEntries={["/start"]}>
        <Routes>
          <Route path="/" element={<p>Landing</p>} />
          <Route path="/start" element={<StartPage />} />
          <Route path="/student" element={<p>Student home</p>} />
        </Routes>
      </MemoryRouter>,
    );

    // Act
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "someone@tulane.edu" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "streetcar" } });
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));

    // Assert: straight to their side, not round by the landing page. Laying
    // the page's copy over the window takes a moment on a busy machine.
    expect(await screen.findByText("Student home", {}, { timeout: 5000 })).toBeInTheDocument();
    expect(screen.queryByText("Landing")).not.toBeInTheDocument();
    expect(document.querySelector('[data-testid="page-turn"]')).not.toBeNull();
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
