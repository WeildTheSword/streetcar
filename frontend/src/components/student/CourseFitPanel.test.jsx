import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, test, vi } from "vitest";
import { CourseFitPanel } from "./CourseFitPanel";

const COURSES = [
  {
    code: "FINE 3010",
    title: "Corporate Finance",
    why: "Core",
    instructor: "A Prof",
    meeting: "MW 9",
    credits: 3,
    fit: "A+",
    rating: { score: 5, count: 22, difficulty: 2.6, url: "https://example.com/a" },
  },
  { code: "CMPS 2200", title: "Algorithms", why: "Useful", instructor: "B Prof", meeting: "TR 9", credits: 3, fit: "B", rating: null },
];

const renderPanel = (props = {}) =>
  render(
    <MemoryRouter>
      <CourseFitPanel courses={COURSES} {...props} />
    </MemoryRouter>,
  );

describe("CourseFitPanel", () => {
  test("lists a row per course as the phone does: code and title, five-bar fit, description, meta and RMP lines", () => {
    // Arrange
    renderPanel();

    // Act
    const meters = screen.getAllByRole("img", { name: /^Fit for your target role/ });

    // Assert
    expect(screen.queryByRole("columnheader")).not.toBeInTheDocument();
    expect(screen.getByText("FINE 3010 · Corporate Finance")).toHaveClass("font-semibold");
    expect(meters.map((m) => m.getAttribute("aria-label"))).toEqual([
      "Fit for your target role: 5 of 5",
      "Fit for your target role: 2 of 5",
    ]);
    expect(screen.queryByText("A+")).not.toBeInTheDocument();
    expect(screen.getByText("Bars show how well each fits your target role.")).toBeInTheDocument();
    expect(screen.getByText("A Prof · MW 9 · 3 credits")).toBeInTheDocument();
    expect(screen.getByText("5.0 RMP · 22 ratings · difficulty 2.6")).toBeInTheDocument();
    expect(screen.getByText("No RMP rating")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "See all" })).toHaveAttribute("href", "/student/courses");
  });

  test("hearting a course hands it to onToggle, and a saved one shows pressed", () => {
    // Arrange
    const onToggle = vi.fn();
    renderPanel({ onToggle, isSaved: (key) => key === "CMPS 2200" });

    // Act
    fireEvent.click(screen.getByRole("button", { name: "Save FINE 3010 to your schedule" }));

    // Assert
    expect(onToggle).toHaveBeenCalledWith(COURSES[0]);
    expect(screen.getByRole("button", { name: "Save FINE 3010 to your schedule" })).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByRole("button", { name: "Save CMPS 2200 to your schedule" })).toHaveAttribute("aria-pressed", "true");
  });
});
