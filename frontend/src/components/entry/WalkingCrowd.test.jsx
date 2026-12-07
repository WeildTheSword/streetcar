import { render, screen } from "@testing-library/react";
import { describe, expect, test } from "vitest";
import { WalkingCrowd } from "./WalkingCrowd";

describe("WalkingCrowd", () => {
  test("renders `count` people standing still in black and white", () => {
    // Arrange + Act
    render(<WalkingCrowd count={5} height={120} />);

    // Assert
    expect(screen.getAllByTestId("walker")).toHaveLength(5);
    expect(screen.getByTestId("walking-crowd")).toHaveClass("entry-crowd--still");
    for (const colour of screen.getAllByTestId("in-colour")) {
      expect(colour).toHaveStyle({ opacity: "0" });
    }
  });

  test("warmed up and walking, they take on their colours and walk on", () => {
    // Arrange
    const { rerender } = render(<WalkingCrowd count={5} height={120} />);

    // Act
    rerender(<WalkingCrowd count={5} height={120} warm walking />);

    // Assert
    expect(screen.getByTestId("walking-crowd")).not.toHaveClass("entry-crowd--still");
    for (const colour of screen.getAllByTestId("in-colour")) {
      expect(colour).toHaveStyle({ opacity: "1" });
    }
  });

  test("warmed up without walking, as under reduced motion, they colour in where they stand", () => {
    // Arrange
    const { rerender } = render(<WalkingCrowd count={3} height={120} />);

    // Act
    rerender(<WalkingCrowd count={3} height={120} warm />);

    // Assert
    expect(screen.getByTestId("walking-crowd")).toHaveClass("entry-crowd--still");
    for (const colour of screen.getAllByTestId("in-colour")) {
      expect(colour).toHaveStyle({ opacity: "1" });
    }
  });
});
