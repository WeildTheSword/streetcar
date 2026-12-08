import { render, screen } from "@testing-library/react-native";
import { FACE_CROP, FACE_SIDE, FaceFigure, faceCrop } from "../components/character/FaceFigure";
import { PEEP_IDS } from "../components/character/palette";

describe("faceCrop", () => {
  test("gives a known drawing its own measured face square", () => {
    // Arrange
    const peepId = 26;

    // Act
    const face = faceCrop(peepId);

    // Assert
    expect(face).toEqual({ x: 36, y: 0, size: FACE_SIDE });
  });

  test("gives a drawing with no entry the fallback square", () => {
    // Arrange
    const peepId = 999;

    // Act
    const face = faceCrop(peepId);

    // Assert
    expect(face).toEqual({ x: 40, y: 16, size: FACE_SIDE });
  });

  test("has a measured square for every drawing a character can be made from", () => {
    // Arrange
    const keys = Object.keys(FACE_CROP);

    // Act
    const missing = PEEP_IDS.filter((id) => !keys.includes(String(id).padStart(3, "0")));

    // Assert
    expect(missing).toEqual([]);
  });
});

describe("FaceFigure", () => {
  test("places the drawing so its own face square fills the frame", async () => {
    // Arrange
    const size = 43;
    const k = size / FACE_SIDE;

    // Act
    await render(<FaceFigure peepId={105} size={size} />);

    // Assert
    expect(screen.getByTestId("face-figure")).toHaveStyle({
      position: "absolute",
      left: -40 * k,
      top: -4 * k,
      height: 324 * k,
    });
  });
});
