import { render, screen } from "@testing-library/react-native";
import { FirmMark } from "../components/FirmMark";

describe("FirmMark", () => {
  test("a firm with a logo shows the logo, not its initials", async () => {
    // Arrange
    const firm = { name: "Goldman Sachs", mark: "GS" };

    // Act
    await render(<FirmMark name={firm.name} mark={firm.mark} />);

    // Assert
    expect(screen.getByLabelText("Goldman Sachs logo")).toBeOnTheScreen();
    expect(screen.queryByText("GS")).toBeNull();
  });

  test("a firm without a logo keeps the initials the API gives it", async () => {
    // Arrange
    const firm = { name: "Evercore", mark: "EV" };

    // Act
    await render(<FirmMark name={firm.name} mark={firm.mark} />);

    // Assert
    expect(screen.getByText("EV")).toBeOnTheScreen();
    expect(screen.queryByLabelText("Evercore logo")).toBeNull();
  });

  test("a firm without a logo or initials shows its name's first two letters", async () => {
    // Arrange
    const name = "Lazard";

    // Act
    await render(<FirmMark name={name} />);

    // Assert
    expect(screen.getByText("LA")).toBeOnTheScreen();
  });
});
