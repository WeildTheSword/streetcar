import { render, screen } from "@testing-library/react-native";
import { FACE_CROP, FACE_SIDE, FaceFigure, bustLayout, faceCrop, faceLayout } from "../components/character/FaceFigure";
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

describe("faceLayout", () => {
  test("lands every drawing's head centre in the middle of the frame", () => {
    // Arrange
    const sizes = [28, 34, 40, 44, 84, 120];

    // Act and Assert
    for (const id of PEEP_IDS)
      for (const s of sizes) {
        const { x, y } = faceCrop(id);
        const { k, left, top, width } = faceLayout(id, s);
        expect(k).toBeCloseTo(s / FACE_SIDE, 6);
        expect(width).toBeCloseTo(240 * k, 6);
        expect(Math.abs(left + (x + 86) * k - s / 2)).toBeLessThan(0.01);
        expect(Math.abs(top + (y + 86) * k - s / 2)).toBeLessThan(0.01);
      }
  });
});

describe("bustLayout", () => {
  test("centres the head at 0.42 of the height with the head whole", () => {
    // Arrange
    const frames = [[96, 120], [140, 160]];

    // Act and Assert
    for (const id of PEEP_IDS)
      for (const [w, h] of frames) {
        const { x, y } = faceCrop(id);
        const { k, left, top, width } = bustLayout(id, w, h);
        expect(k).toBeCloseTo((w * 1.3) / 240, 6);
        expect(width).toBeCloseTo(240 * k, 6);
        expect(Math.abs(left + (x + 86) * k - w / 2)).toBeLessThan(0.01);
        expect(Math.abs(top + (y + 86) * k - h * 0.42)).toBeLessThan(0.01);
        expect(left + x * k).toBeGreaterThanOrEqual(0);
        expect(top + y * k).toBeGreaterThanOrEqual(0);
      }
  });
});
