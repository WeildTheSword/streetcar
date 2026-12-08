import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import { RecommendedStrip } from "./RecommendedStrip";
import { PLANNING_TERM } from "@/lib/terms";

// GET /students/{id}: its `courses` are the recommended courses, ranked by fit.
const COURSES = [
  {
    code: "FINE 4170",
    title: "Financial Modeling",
    credits: 3,
    why: "Pro-forma forecasting: the skill an IB analyst needs on day one.",
    instructor: "C. Edward Fee",
    meeting: "MW 3:30-4:45 pm",
    fit: "A+",
  },
  {
    code: "CMPS 3160",
    title: "Introduction to Data Science",
    credits: 3,
    why: "SQL and Python for the modeling side of the desk.",
    instructor: "Rebecca J Faust",
    meeting: "MWF 9:00-9:50 am",
    fit: "A-",
  },
];

describe("RecommendedStrip", () => {
  test("shows each recommended course with its fit bars, why, meeting and a heart, marked for the tour", () => {
    // Arrange + Act
    render(<RecommendedStrip term={PLANNING_TERM} courses={COURSES} isSaved={(key) => key === "FINE 4170"} onToggle={vi.fn()} />);

    // Assert
    const strip = screen.getByRole("region", { name: "Recommended for you · Spring 2027" });
    expect(strip).toHaveAttribute("data-tour", "recommended");
    expect(within(strip).getByText("1 already saved")).toBeInTheDocument();
    const cards = within(strip).getAllByRole("listitem");
    expect(cards).toHaveLength(2);
    expect(within(cards[0]).getByText("FINE 4170")).toBeInTheDocument();
    expect(within(cards[0]).getByText("Financial Modeling")).toBeInTheDocument();
    expect(within(cards[0]).getByText("Pro-forma forecasting: the skill an IB analyst needs on day one.")).toBeInTheDocument();
    expect(within(cards[0]).getByText("MW 3:30-4:45 pm")).toBeInTheDocument();
    expect(within(cards[0]).getByRole("img", { name: "Fit for your target role: 5 of 5" })).toBeInTheDocument();
    expect(within(cards[0]).getByRole("button", { name: "Save FINE 4170 to your schedule" })).toHaveAttribute("aria-pressed", "true");
    expect(within(cards[1]).getByRole("button", { name: "Save CMPS 3160 to your schedule" })).toHaveAttribute("aria-pressed", "false");
  });

  test("a heart hands the course on to be saved", () => {
    // Arrange
    const onToggle = vi.fn();
    render(<RecommendedStrip term={PLANNING_TERM} courses={COURSES} isSaved={() => false} onToggle={onToggle} />);

    // Act
    fireEvent.click(screen.getByRole("button", { name: "Save CMPS 3160 to your schedule" }));

    // Assert
    expect(onToggle).toHaveBeenCalledWith(COURSES[1]);
  });

  test("with no recommendations yet it says so, and the tour still has its target", () => {
    // Arrange + Act
    render(<RecommendedStrip term={PLANNING_TERM} courses={[]} isSaved={() => false} onToggle={vi.fn()} />);

    // Assert
    expect(screen.getByRole("region", { name: "Recommended for you · Spring 2027" })).toHaveAttribute("data-tour", "recommended");
    expect(screen.getByText("No course recommendations yet.")).toBeInTheDocument();
  });

  test("while the recommendations load it says so rather than that there are none", () => {
    // Arrange + Act
    render(<RecommendedStrip term={PLANNING_TERM} courses={[]} loading isSaved={() => false} onToggle={vi.fn()} />);

    // Assert
    expect(screen.getByText("Loading recommendations…")).toBeInTheDocument();
    expect(screen.queryByText("No course recommendations yet.")).not.toBeInTheDocument();
  });
});
