import { AccessibilityInfo, Animated } from "react-native";
import { act, render, screen } from "@testing-library/react-native";
import { PastelBackground } from "../components/PastelBackground";

const hidden = { includeHiddenElements: true };

describe("PastelBackground", () => {
  afterEach(() => jest.restoreAllMocks());

  test("lays a gradient behind the screen, which screen readers skip", async () => {
    // Arrange
    jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(false);

    // Act
    await render(<PastelBackground />);
    await act(async () => {});

    // Assert
    const background = screen.getByTestId("pastel-background", hidden);
    expect(background.props.accessibilityElementsHidden).toBe(true);
  });

  test("with motion on, the gradient slides in a loop", async () => {
    // Arrange
    jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(false);
    const loop = jest.spyOn(Animated, "loop");

    // Act
    await render(<PastelBackground />);
    await act(async () => {});

    // Assert
    expect(loop).toHaveBeenCalled();
  });

  test("with Reduce Motion on, the gradient stays still", async () => {
    // Arrange
    jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(true);
    const loop = jest.spyOn(Animated, "loop");

    // Act
    await render(<PastelBackground />);
    await act(async () => {});

    // Assert
    expect(loop).not.toHaveBeenCalled();
  });
});
