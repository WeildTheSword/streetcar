import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, test } from "vitest";
import { PathDeck } from "@/components/student/PathDeck";
import { FALLBACK_STUDENT } from "@/data/fallback";

const top = () => screen.getByTestId("path-card-top");

describe("PathDeck", () => {
  test("renders the best fit on top with its match, the likeliest firm and the one-line why", () => {
    // Arrange, Act
    render(<PathDeck portal={FALLBACK_STUDENT} goalRole="Investment Banker" />);

    // Assert
    expect(screen.getByRole("heading", { name: "Investment Banker" })).toBeInTheDocument();
    expect(within(top()).getByText("Best current fit")).toBeInTheDocument();
    expect(within(top()).getByText("87")).toBeInTheDocument();
    expect(within(top()).getByText("Most likely to take you")).toBeInTheDocument();
    expect(within(top()).getByText("5 Freeman alumni")).toBeInTheDocument();
    expect(within(top()).getByText("Best odds")).toBeInTheDocument();
    expect(within(top()).getByTestId("path-person")).toBeInTheDocument();
    expect(screen.getByTestId("path-why")).toHaveTextContent(FALLBACK_STUDENT.matchBasis);
    expect(document.querySelector('[data-tour="hero"]')).not.toBeNull();
  });

  test("Next path and Previous path change the top card, and the keyboard does the same", () => {
    // Arrange
    render(<PathDeck portal={FALLBACK_STUDENT} goalRole="Investment Banker" />);

    // Act, Assert
    fireEvent.click(screen.getByRole("button", { name: "Next path" }));
    expect(within(top()).getByRole("heading")).toHaveTextContent("Private Equity Analyst");
    expect(within(top()).getByText("2nd best fit")).toBeInTheDocument();
    expect(screen.getByTestId("path-why")).toHaveTextContent("8 points from your target role");

    fireEvent.keyDown(screen.getByRole("group", { name: "Career paths" }), { key: "ArrowRight" });
    expect(within(top()).getByRole("heading")).toHaveTextContent("M&A Consultant");

    fireEvent.keyDown(screen.getByRole("group", { name: "Career paths" }), { key: "ArrowRight" });
    expect(within(top()).getByRole("heading")).toHaveTextContent("Corporate Strategy");

    fireEvent.click(screen.getByRole("button", { name: "Previous path" }));
    expect(within(top()).getByRole("heading")).toHaveTextContent("M&A Consultant");

    for (let i = 0; i < 3; i += 1) fireEvent.click(screen.getByRole("button", { name: "Next path" }));
    expect(within(top()).getByRole("heading")).toHaveTextContent("Investment Banker");
  });

  test("Your target tags the card of the chosen goal and follows a changed goal", () => {
    // Arrange
    const { rerender } = render(<PathDeck portal={FALLBACK_STUDENT} goalRole="Investment Banker" />);
    expect(within(top()).getByTestId("your-target")).toBeInTheDocument();

    // Act
    rerender(<PathDeck portal={FALLBACK_STUDENT} goalRole="M&A Consultant" />);

    // Assert
    expect(within(top()).queryByTestId("your-target")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Next path" }));
    fireEvent.click(screen.getByRole("button", { name: "Next path" }));
    expect(within(top()).getByRole("heading")).toHaveTextContent("M&A Consultant");
    expect(within(top()).getByTestId("your-target")).toHaveTextContent("Your target");
  });

  test("a chosen role the deck does not deal retitles the target card, so no unchosen role shows as the target", () => {
    // Arrange, Act
    render(<PathDeck portal={FALLBACK_STUDENT} goalRole="Software Engineer" />);

    // Assert
    expect(within(top()).getByRole("heading")).toHaveTextContent("Software Engineer");
    expect(within(top()).getByTestId("your-target")).toBeInTheDocument();
    expect(screen.queryByText("Investment Banker")).not.toBeInTheDocument();
  });
});
