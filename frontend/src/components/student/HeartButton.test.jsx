import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import { HeartButton } from "./HeartButton";

describe("HeartButton", () => {
  test("renders as a toggle named for what it saves", () => {
    // Arrange
    const label = "Save FINE 4170 to your schedule";

    // Act
    render(<HeartButton on={false} onClick={() => {}} label={label} />);

    // Assert
    expect(screen.getByRole("button", { name: label })).toHaveAttribute("aria-pressed", "false");
  });

  test("a click calls onClick", () => {
    // Arrange
    const onClick = vi.fn();
    render(<HeartButton on onClick={onClick} label="Remove FINE 4170 from your schedule" />);

    // Act
    fireEvent.click(screen.getByRole("button", { name: "Remove FINE 4170 from your schedule" }));

    // Assert
    expect(onClick).toHaveBeenCalledTimes(1);
  });
});
