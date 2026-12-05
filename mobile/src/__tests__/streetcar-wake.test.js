import { AccessibilityInfo } from "react-native";
import { act, render, screen } from "@testing-library/react-native";
import { StreetcarWake, drawStreetcar } from "../components/StreetcarWake";

const GRID = { cols: 70, rows: 17, size: 8 };
const BLANK = " ";

describe("drawStreetcar", () => {
  test("draws the wire, the car and the rails, and nothing where the car is not", () => {
    // Arrange
    const { cols, rows, size } = GRID;
    const cw = size * 0.6;
    const carX = cols * cw - 190; // the car near the right-hand end

    // Act
    const lines = drawStreetcar({ ...GRID, carX });

    // Assert
    expect(lines).toHaveLength(rows);
    for (const line of lines) expect(line).toHaveLength(cols);
    // the overhead wire runs the whole width
    expect(lines[0].trim().length + lines[1].trim().length).toBeGreaterThanOrEqual(cols);
    // a rail row with no gaps in it
    expect(lines.some((line) => !line.includes(BLANK))).toBe(true);
    // the car's outline is the densest glyph
    expect(lines.join("")).toContain("@");
    // left of the car, between the wire and the rails, the field is empty
    for (const line of lines.slice(4, 9)) expect(line.slice(0, 10)).toBe(BLANK.repeat(10));
  });

  test("a warm wake shows denser glyphs than the cold field around it", () => {
    // Arrange
    const { cols, rows } = GRID;
    const heat = new Float32Array(cols * rows);
    const row = 6;
    for (let i = 0; i < 8; i++) heat[row * cols + i] = 1;

    // Act
    const lines = drawStreetcar({ ...GRID, carX: 2000, heat });

    // Assert
    expect(lines[row].slice(0, 8)).not.toBe(BLANK.repeat(8));
    expect(lines[row].slice(20, 28)).toBe(BLANK.repeat(8));
  });
});

describe("StreetcarWake", () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  const frame = () => screen.getByTestId("streetcar-rows").props.children;

  test("rides along its tracks as time passes", async () => {
    // Arrange
    jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(false);
    await render(<StreetcarWake />);
    await act(async () => {});
    expect(screen.getByLabelText(/streetcar drawn in characters/i)).toBeOnTheScreen();
    const first = frame();

    // Act
    await act(async () => {
      jest.advanceTimersByTime(1500);
    });

    // Assert
    expect(frame()).not.toBe(first);
  });

  test("stands still when Reduce Motion is on", async () => {
    // Arrange
    jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(true);
    await render(<StreetcarWake />);
    await act(async () => {});
    const first = frame();

    // Act
    await act(async () => {
      jest.advanceTimersByTime(1500);
    });

    // Assert
    expect(frame()).toBe(first);
  });

  test("holds its frame while paused, as under a covering screen", async () => {
    // Arrange
    jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(false);
    await render(<StreetcarWake paused />);
    await act(async () => {});
    const first = frame();

    // Act
    await act(async () => {
      jest.advanceTimersByTime(1500);
    });

    // Assert
    expect(frame()).toBe(first);
  });
});
