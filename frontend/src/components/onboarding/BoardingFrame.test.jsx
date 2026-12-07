import { render, screen, within } from "@testing-library/react";
import { describe, expect, test } from "vitest";
import { BoardingFrame, TransferSlip } from "./BoardingFrame";

describe("BoardingFrame", () => {
  test("renders the hero, the lede, the step inside the transfer slip, and the street with its streetcar", () => {
    // Arrange + Act
    render(
      <BoardingFrame step={0} lede="Your transcript is your ticket to ride.">
        <h1>Load your student profile</h1>
      </BoardingFrame>,
    );

    // Assert
    expect(screen.getByText(/ALL/)).toHaveTextContent("ALLABOARD.");
    expect(screen.getByText("Your transcript is your ticket to ride.")).toBeInTheDocument();
    expect(within(screen.getByTestId("transfer-slip")).getByRole("heading", { name: "Load your student profile" })).toBeInTheDocument();
    expect(screen.getByTestId("shotgun-street")).toBeInTheDocument();
    expect(screen.getByTestId("riding-car")).toHaveClass("boarding-car");
  });
});

describe("TransferSlip", () => {
  test("on the transcript step Profile is ticked off and Transcript is the current tab", () => {
    // Arrange + Act
    render(<TransferSlip step={1}>content</TransferSlip>);

    // Assert
    const tabs = within(screen.getByRole("list", { name: "Steps" })).getAllByRole("listitem");
    expect(tabs[0]).toHaveTextContent("Profile (done)");
    expect(tabs[1]).toHaveAttribute("aria-current", "step");
    expect(tabs[1]).toHaveTextContent("Transcript");
    expect(tabs[2]).not.toHaveAttribute("aria-current");
    expect(screen.getByText("NO. 0002")).toBeInTheDocument();
  });

  test("moving on a step ticks the last one off and makes the next one current", () => {
    // Arrange
    const { rerender } = render(<TransferSlip step={0}>content</TransferSlip>);
    const tabs = () => within(screen.getByRole("list", { name: "Steps" })).getAllByRole("listitem");
    expect(tabs()[0]).toHaveAttribute("aria-current", "step");

    // Act
    rerender(<TransferSlip step={1}>content</TransferSlip>);

    // Assert
    expect(tabs()[0]).not.toHaveAttribute("aria-current");
    expect(tabs()[0]).toHaveTextContent("(done)");
    expect(tabs()[1]).toHaveAttribute("aria-current", "step");
  });
});
