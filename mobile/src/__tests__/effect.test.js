import { AccessibilityInfo, Animated, Text } from "react-native";
import { act, render, screen } from "@testing-library/react-native";
import { Effect, Effects } from "../components/Effect";

describe("Effect", () => {
  afterEach(() => jest.restoreAllMocks());

  test("under Reduce Motion the content is simply there, not hidden", async () => {
    // Arrange
    const spring = jest.spyOn(Animated, "spring");

    // Act
    await render(
      <Effect>
        <Text>Welcome</Text>
      </Effect>,
    );
    await act(async () => {});

    // Assert
    expect(screen.getByText("Welcome")).toBeOnTheScreen();
    expect(spring).not.toHaveBeenCalled();
  });

  test("with motion allowed it springs in with the animate-ui stiffness and damping", async () => {
    // Arrange
    jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(false);
    const spring = jest.spyOn(Animated, "spring");

    // Act
    await render(
      <Effect delay={40}>
        <Text>Welcome</Text>
      </Effect>,
    );
    await act(async () => {});

    // Assert
    expect(screen.getByTestId("effect", { includeHiddenElements: true })).toBeOnTheScreen();
    expect(spring).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ stiffness: 200, damping: 20, delay: 40 }));
  });

  test("Effects staggers its children by holdDelay", async () => {
    // Arrange
    jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(false);
    const spring = jest.spyOn(Animated, "spring");

    // Act
    await render(
      <Effects>
        <Text>One</Text>
        {null}
        <Text>Two</Text>
        {false}
        <Text>Three</Text>
      </Effects>,
    );
    await act(async () => {});

    // Assert
    expect(spring.mock.calls.map(([, config]) => config.delay)).toEqual([0, 90, 180]);
    expect(screen.getAllByTestId("effect", { includeHiddenElements: true })).toHaveLength(3);
  });
});
