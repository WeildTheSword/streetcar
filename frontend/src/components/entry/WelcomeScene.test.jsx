import { render, screen } from "@testing-library/react";
import { describe, expect, test } from "vitest";
import { WelcomeLine, WelcomeScene } from "./WelcomeScene";

describe("WelcomeScene and WelcomeLine", () => {
  test("renders the streetcar and its six in plain line art", () => {
    // Arrange + Act
    render(
      <>
        <WelcomeScene />
        <WelcomeLine />
      </>,
    );

    // Assert
    expect(screen.getByRole("img", { name: "Streetcar" })).toBeInTheDocument();
    expect(screen.getAllByTestId("line-person")).toHaveLength(6);
    for (const colour of screen.getAllByTestId("in-colour")) {
      expect(colour).toHaveStyle({ opacity: "0" });
    }
  });

  test("warmed up, the six take on their colours", () => {
    // Arrange
    const { rerender } = render(<WelcomeLine />);

    // Act
    rerender(<WelcomeLine warm />);

    // Assert
    const colours = screen.getAllByTestId("in-colour");
    expect(colours).toHaveLength(6);
    for (const colour of colours) {
      expect(colour).toHaveStyle({ opacity: "1" });
    }
  });
});
