import { render, screen, within } from "@testing-library/react";
import { describe, expect, test } from "vitest";
import { BoardingFrame, TransferSlip } from "./BoardingFrame";

describe("BoardingFrame", () => {
  test("renders the streetcar with its six, ALL ABOARD., the walk through, the step on the slip and the street", () => {
    // Arrange + Act
    render(
      <BoardingFrame step={0} steps={["Choose your major.", "Pick a goal.", "Press Next."]} at={1}>
        <h1>Load your student profile</h1>
      </BoardingFrame>,
    );

    // Assert
    expect(screen.getByRole("img", { name: "Streetcar" })).toBeInTheDocument();
    expect(screen.getByTestId("boarding-logo")).toHaveAttribute("src", expect.stringContaining("streetcar-frozen"));
    expect(screen.getByText("ALL")).toBeInTheDocument();
    expect(screen.getByText("ABOARD.")).toBeInTheDocument();
    const walk = within(screen.getByRole("list", { name: "What to do" })).getAllByRole("listitem");
    expect(walk[0]).toHaveTextContent("Choose your major. (done)");
    expect(walk[1]).toHaveAttribute("aria-current", "step");
    expect(walk[2]).not.toHaveAttribute("aria-current");
    expect(within(screen.getByTestId("transfer-slip")).getByRole("heading", { name: "Load your student profile" })).toBeInTheDocument();
    expect(screen.getByTestId("shotgun-street")).toBeInTheDocument();
  });

  test("the walk through moves on when the student does", () => {
    // Arrange
    const steps = ["Tick the box.", "Choose the PDF."];
    const { rerender } = render(<BoardingFrame step={1} steps={steps} at={0}>slip</BoardingFrame>);

    // Act
    rerender(<BoardingFrame step={1} steps={steps} at={1}>slip</BoardingFrame>);

    // Assert
    const walk = within(screen.getByRole("list", { name: "What to do" })).getAllByRole("listitem");
    expect(walk[0]).toHaveTextContent("(done)");
    expect(walk[1]).toHaveAttribute("aria-current", "step");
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
