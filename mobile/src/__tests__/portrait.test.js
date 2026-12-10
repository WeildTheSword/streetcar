import { render, screen } from "@testing-library/react-native";
import { FACE_SIDE, bustLayout, faceLayout } from "../components/character/FaceFigure";
import { Portrait } from "../components/character/Portrait";

const character = { peepId: 20, skin: "#e3b394", clothes: "#bfddf3" };

describe("Portrait", () => {
  test("draws a round face frame labelled with the name, the drawing placed by faceLayout", async () => {
    // Arrange
    const layout = faceLayout(20, 40);

    // Act
    await render(<Portrait character={character} name="David Chen" size={40} />);

    // Assert
    expect(screen.getByLabelText("David Chen")).toHaveStyle({ width: 40, height: 40, borderRadius: 20, overflow: "hidden" });
    expect(screen.getByTestId("portrait-figure")).toHaveStyle({ left: layout.left, top: layout.top });
    expect(layout.k).toBeCloseTo(40 / FACE_SIDE, 6);
  });

  test("draws a bust in a size by height frame placed by bustLayout", async () => {
    // Arrange
    const layout = bustLayout(20, 96, 120);

    // Act
    await render(<Portrait character={character} name="David Chen" size={96} height={120} shape="bust" />);

    // Assert
    expect(screen.getByLabelText("David Chen")).toHaveStyle({ width: 96, height: 120, overflow: "hidden" });
    expect(screen.getByTestId("portrait-figure")).toHaveStyle({ left: layout.left, top: layout.top });
  });

  test("grows the frame by 4 and rings it in burgundy, keeping the figure's layout", async () => {
    // Arrange
    const layout = faceLayout(20, 40);

    // Act
    await render(<Portrait character={character} name="David Chen" size={40} ring />);

    // Assert
    expect(screen.getByLabelText("David Chen")).toHaveStyle({ width: 44, height: 44, borderWidth: 2, borderColor: "#5a1f2b" });
    expect(screen.getByTestId("portrait-figure")).toHaveStyle({ left: layout.left, top: layout.top });
  });

  test("shows the initials of the name when there is no character", async () => {
    // Arrange and Act
    await render(<Portrait character={null} name="Morgan Lee" size={40} />);

    // Assert
    expect(screen.getByText("ML")).toBeOnTheScreen();
    expect(screen.getByLabelText("Morgan Lee")).toBeOnTheScreen();
    expect(screen.queryByTestId("portrait-figure")).toBeNull();
  });

  test("shows the initials centred in a bust frame with no character", async () => {
    // Arrange and Act
    await render(<Portrait character={null} name="Morgan Lee" size={96} height={120} shape="bust" />);

    // Assert
    expect(screen.getByText("ML")).toBeOnTheScreen();
    expect(screen.getByLabelText("Morgan Lee")).toHaveStyle({ width: 96, height: 120 });
  });
});
