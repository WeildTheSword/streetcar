import { render, screen } from "@testing-library/react";
import { describe, expect, test } from "vitest";
import { PathHeader } from "./PathHeader";

const at = (hour) => new Date(2026, 11, 7, hour, 5);

describe("PathHeader", () => {
  test("greets the student by the time of day and their first name in heavy caps, then the fit line", () => {
    // Arrange, Act
    render(<PathHeader firstName="Michael" percent={87} role="Investment Banker" now={at(9)} />);

    // Assert
    expect(screen.getByRole("heading", { level: 1, name: "MORNING, MICHAEL." })).toBeInTheDocument();
    expect(screen.getByTestId("fit-line")).toHaveTextContent("YOU ARE AN 87% FIT FOR INVESTMENT BANKER.");
    expect(screen.queryByText(/ten-year bet/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Welcome back/)).not.toBeInTheDocument();
  });

  test.each([
    [11, "MORNING"],
    [12, "AFTERNOON"],
    [16, "AFTERNOON"],
    [17, "EVENING"],
    [23, "EVENING"],
    [0, "MORNING"],
  ])("at %i o'clock it says %s", (hour, word) => {
    // Arrange, Act
    render(<PathHeader firstName="Michael" percent={87} role="Investment Banker" now={at(hour)} />);

    // Assert
    expect(screen.getByRole("heading", { level: 1 })).toHaveAccessibleName(`${word}, MICHAEL.`);
  });

  test("a changed goal changes the fit line, with the article that fits the number", () => {
    // Arrange
    const { rerender } = render(<PathHeader firstName="Michael" percent={87} role="Investment Banker" now={at(9)} />);

    // Act
    rerender(<PathHeader firstName="Michael" percent={79} role="Private Equity Analyst" now={at(9)} />);

    // Assert
    expect(screen.getByTestId("fit-line")).toHaveTextContent("YOU ARE A 79% FIT FOR PRIVATE EQUITY ANALYST.");
  });
});
