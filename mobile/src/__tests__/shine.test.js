import { AccessibilityInfo, Text } from "react-native";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { Shine } from "../components/Shine";

const hidden = { includeHiddenElements: true };

describe("Shine", () => {
  afterEach(() => jest.restoreAllMocks());

  test("lays a sweep of light over what it wraps, which screen readers skip", async () => {
    // Arrange
    jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(false);

    // Act
    await render(
      <Shine>
        <Text>Get started</Text>
      </Shine>,
    );
    await act(async () => {});
    await act(async () => {
      fireEvent(screen.getByTestId("shine-clip", hidden), "layout", { nativeEvent: { layout: { width: 342, height: 56 } } });
    });

    // Assert
    expect(screen.getByText("Get started")).toBeOnTheScreen();
    const sweep = screen.getByTestId("shine", hidden);
    expect(sweep.props.accessibilityElementsHidden).toBe(true);
  });

  test("with Reduce Motion on, there is no sweep", async () => {
    // Arrange
    jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(true);

    // Act
    await render(
      <Shine>
        <Text>Get started</Text>
      </Shine>,
    );
    await act(async () => {});
    await act(async () => {
      fireEvent(screen.getByTestId("shine-clip", hidden), "layout", { nativeEvent: { layout: { width: 342, height: 56 } } });
    });

    // Assert
    expect(screen.queryByTestId("shine", hidden)).toBeNull();
  });
});
