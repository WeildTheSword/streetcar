import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, test } from "vitest";
import { RmpLine } from "./RmpLine";

const RATING = { score: 4.25, count: 1, difficulty: 3, url: "https://www.ratemyprofessors.com/professor/1" };

describe("RmpLine", () => {
  test("renders the score, the count and the difficulty, or says there is no rating", () => {
    // Arrange
    const { rerender } = render(<RmpLine rating={RATING} instructor="Vinh C Tran" />);

    // Act
    const line = screen.getByRole("link", { name: "Rate My Professors: 4.3 out of 5 from 1 ratings for Vinh C Tran" });
    rerender(<RmpLine rating={null} instructor="Vinh C Tran" />);

    // Assert
    expect(line).toHaveTextContent("4.3 RMP · 1 rating · difficulty 3.0");
    expect(screen.getByText("No RMP rating")).toBeInTheDocument();
  });

  test("opens the professor's RMP page in a new tab", () => {
    // Arrange
    render(<RmpLine rating={RATING} instructor="Vinh C Tran" />);
    const link = screen.getByRole("link", { name: /Rate My Professors/ });

    // Act
    fireEvent.click(link);

    // Assert
    expect(link).toHaveAttribute("href", RATING.url);
    expect(link).toHaveAttribute("target", "_blank");
  });
});
