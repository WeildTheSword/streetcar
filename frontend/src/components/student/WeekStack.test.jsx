import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, test } from "vitest";
import { WeekStack } from "./WeekStack";

const ACTIONS = [
  { title: "Update resume headline", detail: "Swapped the word.", meta: "Done Nov 12", done: true },
  { title: "Submit 4 more applications", detail: "You are at 14.", meta: "Due Fri", done: false },
  { title: "Reply to Sarah", detail: "She answered.", meta: "Due Mon", done: false },
  { title: "Book mock interview", detail: "With Bill.", meta: "Due Tue", done: false },
];

describe("WeekStack", () => {
  test("shows the count done, the done item struck through with its date, and a Show all pill", () => {
    // Arrange
    render(<WeekStack actions={ACTIONS} />);

    // Act
    const done = screen.getByText("Update resume headline");

    // Assert
    expect(screen.getByRole("heading", { name: "This week" })).toBeInTheDocument();
    expect(screen.getByText("1 of 4 done")).toBeInTheDocument();
    expect(done).toHaveClass("line-through");
    expect(screen.getByText("Done Nov 12")).toBeInTheDocument();
    expect(screen.getByText("Submit 4 more applications")).not.toHaveClass("line-through");
    expect(screen.getByRole("button", { name: "Show all 4" })).toHaveAttribute("aria-expanded", "false");
  });

  test("Show all opens the full list and Show less folds it back into the stack", () => {
    // Arrange
    render(<WeekStack actions={ACTIONS} />);
    const stack = screen.getByTestId("week-stack-cards");
    expect(stack).toHaveAttribute("data-open", "false");

    // Act
    fireEvent.click(screen.getByRole("button", { name: "Show all 4" }));

    // Assert
    expect(stack).toHaveAttribute("data-open", "true");
    const less = screen.getByRole("button", { name: "Show less" });
    expect(less).toHaveAttribute("aria-expanded", "true");
    fireEvent.click(less);
    expect(stack).toHaveAttribute("data-open", "false");
    expect(screen.getByRole("button", { name: "Show all 4" })).toBeInTheDocument();
  });

  test("a single action has no toggle", () => {
    // Arrange
    render(<WeekStack actions={[ACTIONS[1]]} />);

    // Act
    const toggle = screen.queryByRole("button");

    // Assert
    expect(toggle).not.toBeInTheDocument();
  });
});
