import { act, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { END_MS, forgetOpeningPlayed } from "./openingTimeline";
import { PhoneOpening } from "./PhoneOpening";

/* a phone, with reduced motion set or not */
function phone({ reduced = false } = {}) {
  window.matchMedia = vi.fn((query) => ({
    media: query,
    matches: query.includes("prefers-reduced-motion") ? reduced : false,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
}

const renderOpening = () =>
  render(
    <MemoryRouter initialEntries={["/start"]}>
      <Routes>
        <Route path="/start" element={<PhoneOpening />} />
        <Route path="/sign-in" element={<p>Sign-in page</p>} />
        <Route path="/create-account" element={<p>Create-account page</p>} />
      </Routes>
    </MemoryRouter>,
  );

describe("PhoneOpening", () => {
  beforeEach(() => {
    forgetOpeningPlayed();
    vi.useFakeTimers({
      toFake: ["setTimeout", "clearTimeout", "requestAnimationFrame", "cancelAnimationFrame", "performance"],
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    delete window.matchMedia;
  });

  test("renders the opening line first, the ways on hidden until it is over", () => {
    // Arrange
    phone();

    // Act
    renderOpening();

    // Assert
    expect(screen.getByRole("heading", { name: "Your career starts today" })).toBeInTheDocument();
    expect(screen.getAllByTestId("headline-word").map((word) => word.textContent)).toEqual(["YOUR", "CAREER", "STARTS"]);
    expect(screen.getAllByTestId("stopping-person")).toHaveLength(6);
    expect(screen.getByTestId("ways-on")).toHaveAttribute("aria-hidden", "true");
    expect(screen.queryByRole("button", { name: "Get started" })).not.toBeInTheDocument();
  });

  test("once it has played, it rests on the last frame and the ways on can be used", () => {
    // Arrange
    phone();
    renderOpening();

    // Act
    act(() => vi.advanceTimersByTime(END_MS + 50));

    // Assert
    expect(screen.queryByRole("heading", { name: "Your career starts today" })).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Find your path to the right job" })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Streetcar" }).style.opacity).toBe("1");
    expect(screen.getByRole("button", { name: "Get started" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "I already have an account" })).toBeInTheDocument();
  });

  test("under reduced motion it shows the last frame at once, without the opening line", () => {
    // Arrange
    phone({ reduced: true });

    // Act
    renderOpening();

    // Assert
    expect(screen.queryByTestId("opening-line")).not.toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Streetcar" })).toHaveStyle({
      opacity: "1",
      transform: "translateY(0px) scaleX(1) scaleY(1)",
    });
    for (const skin of screen.getAllByTestId("skin")) expect(skin.style.opacity).toBe("1");
    expect(screen.queryByTestId("shine")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Get started" })).toBeInTheDocument();
  });

  test("coming back to it in the same visit shows the last frame at once", () => {
    // Arrange
    phone();
    const first = renderOpening();
    first.unmount();

    // Act
    renderOpening();

    // Assert
    expect(screen.queryByTestId("opening-line")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "I already have an account" })).toBeInTheDocument();
  });

  test("I already have an account leads to the sign-in form", () => {
    // Arrange
    phone({ reduced: true });
    renderOpening();

    // Act
    fireEvent.click(screen.getByRole("button", { name: "I already have an account" }));

    // Assert
    expect(screen.getByText("Sign-in page")).toBeInTheDocument();
  });

  test("Get started leads to making an account", () => {
    // Arrange
    phone({ reduced: true });
    renderOpening();

    // Act
    fireEvent.click(screen.getByRole("button", { name: "Get started" }));

    // Assert
    expect(screen.getByText("Create-account page")).toBeInTheDocument();
  });
});
