import { render, screen } from "@testing-library/react";
import { describe, expect, test } from "vitest";
import { FitMeter, fitBars } from "./FitMeter";

describe("FitMeter", () => {
  test("renders five bars and the accessible label, filling as many as the letter earns", () => {
    // Arrange
    render(<FitMeter fit="A" />);

    // Act
    const meter = screen.getByRole("img", { name: "Fit for your target role: 4 of 5" });

    // Assert
    expect(meter.children).toHaveLength(5);
    expect(meter.querySelectorAll('[data-on="true"]')).toHaveLength(4);
  });

  test("an unknown letter fills one bar and says so in the label", () => {
    // Arrange
    render(<FitMeter fit="Z" />);

    // Act
    const meter = screen.getByRole("img");

    // Assert
    expect(meter).toHaveAccessibleName("Fit for your target role: 1 of 5");
  });

  test.each([
    ["A+", 5],
    ["A", 4],
    ["A-", 3],
    ["A−", 3],
    ["B+", 2],
    ["B", 2],
    ["B-", 1],
    ["B−", 1],
    ["C", 1],
    [undefined, 1],
  ])("fitBars(%s) is %i", (letter, bars) => {
    // Arrange / Act
    const result = fitBars(letter);

    // Assert
    expect(result).toBe(bars);
  });
});
