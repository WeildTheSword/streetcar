import { render, screen } from "@testing-library/react";
import { describe, expect, test } from "vitest";
import { FirmMark } from "./FirmMark";

describe("FirmMark", () => {
  test("a firm with a logo shows the logo, not its initials", () => {
    // Arrange
    const firm = { name: "Goldman Sachs", mark: "GS" };

    // Act
    render(<FirmMark name={firm.name} mark={firm.mark} />);

    // Assert
    expect(screen.getByRole("img", { name: "Goldman Sachs logo" })).toBeInTheDocument();
    expect(screen.queryByText("GS")).not.toBeInTheDocument();
  });

  test("a firm without a logo keeps the initials it is given", () => {
    // Arrange
    const firm = { name: "Evercore", mark: "EV" };

    // Act
    render(<FirmMark name={firm.name} mark={firm.mark} />);

    // Assert
    expect(screen.getByText("EV")).toBeInTheDocument();
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
  });

  test("a firm without a logo or initials shows its name's first two letters", () => {
    // Arrange
    const name = "Lazard";

    // Act
    render(<FirmMark name={name} />);

    // Assert
    expect(screen.getByText("LA")).toBeInTheDocument();
  });
});
