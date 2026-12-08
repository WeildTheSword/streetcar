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
    expect(within(screen.getByTestId("boarding-logo")).getAllByTestId("boarding-person")).toHaveLength(6);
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

  test("a walk line can carry a value on its right, as the scan's stages do", () => {
    // Arrange
    const steps = [
      { text: "Reading your transcript", value: "10 credits · GPA 4.00" },
      { text: "Matching cohort outcomes", value: null },
    ];

    // Act
    render(<BoardingFrame step={2} steps={steps} at={1} settled>slip</BoardingFrame>);

    // Assert
    const walk = within(screen.getByRole("list", { name: "What to do" })).getAllByRole("listitem");
    expect(walk[0]).toHaveTextContent("Reading your transcript");
    expect(walk[0]).toHaveTextContent("10 credits · GPA 4.00");
    expect(walk[1]).toHaveAttribute("aria-current", "step");
    expect(walk[1]).toHaveTextContent(/^2Matching cohort outcomes$/);
  });
});

describe("TransferSlip", () => {
  test("the rail reads Profile, Transcript, Ticket", () => {
    // Arrange + Act
    render(<TransferSlip step={0}>content</TransferSlip>);

    // Assert
    const tabs = within(screen.getByRole("list", { name: "Steps" })).getAllByRole("listitem");
    expect(tabs.map((tab) => tab.textContent)).toEqual(["1Profile", "2Transcript", "3Ticket"]);
    expect(screen.queryByText(/Fingerprint/i)).not.toBeInTheDocument();
  });

  test("a complete slip ticks off the Ticket tab too and keeps its number", () => {
    // Arrange
    const { rerender } = render(<TransferSlip step={2}>content</TransferSlip>);
    const tabs = () => within(screen.getByRole("list", { name: "Steps" })).getAllByRole("listitem");
    expect(tabs()[2]).toHaveAttribute("aria-current", "step");

    // Act
    rerender(
      <TransferSlip step={2} complete>
        content
      </TransferSlip>,
    );

    // Assert
    expect(tabs()[2]).toHaveTextContent("Ticket (done)");
    expect(tabs()[2]).not.toHaveAttribute("aria-current");
    expect(screen.getByText("NO. 0003")).toBeInTheDocument();
  });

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
