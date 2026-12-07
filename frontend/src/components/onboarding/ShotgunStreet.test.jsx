import { render, screen } from "@testing-library/react";
import { describe, expect, test } from "vitest";
import { ShotgunStreet } from "./ShotgunStreet";

describe("ShotgunStreet", () => {
  test("draws a row of houses with the track in front, hidden from screen readers, at the height asked", () => {
    // Arrange + Act
    render(<ShotgunStreet height={180} />);

    // Assert
    const street = screen.getByTestId("shotgun-street");
    expect(street).toHaveAttribute("aria-hidden", "true");
    expect(street).toHaveStyle({ height: "180px" });
    expect(street.querySelectorAll("g > path[fill^='#']").length).toBeGreaterThan(10);
    expect(street.querySelector('[data-testid="track"]')).not.toBeNull();
  });

  test("lays the houses out the same way every time", () => {
    // Arrange
    const first = render(<ShotgunStreet />).container.innerHTML;

    // Act
    const second = render(<ShotgunStreet />).container.innerHTML;

    // Assert
    expect(second).toBe(first);
  });
});
