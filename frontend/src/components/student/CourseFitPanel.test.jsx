import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, test } from "vitest";
import { CourseFitPanel } from "./CourseFitPanel";

const COURSES = [
  { code: "FINE 3010", title: "Corporate Finance", why: "Core", instructor: "A Prof", meeting: "MW 9", credits: 3, fit: "A+" },
  { code: "CMPS 2200", title: "Algorithms", why: "Useful", instructor: "B Prof", meeting: "TR 9", credits: 3, fit: "B" },
];

describe("CourseFitPanel", () => {
  test("shows each course's fit as a five-bar meter under a Fit heading, not as a letter", () => {
    // Arrange
    render(
      <MemoryRouter>
        <CourseFitPanel courses={COURSES} />
      </MemoryRouter>,
    );

    // Act
    const meters = screen.getAllByRole("img", { name: /^Fit for your target role/ });

    // Assert
    expect(screen.getByRole("columnheader", { name: "Fit" })).toBeInTheDocument();
    expect(meters.map((m) => m.getAttribute("aria-label"))).toEqual([
      "Fit for your target role: 5 of 5",
      "Fit for your target role: 2 of 5",
    ]);
    expect(screen.queryByText("A+")).not.toBeInTheDocument();
  });
});
