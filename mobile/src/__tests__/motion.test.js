import { AccessibilityInfo, Animated, Text } from "react-native";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react-native";
import { Rise } from "../components/motion";
import { Button } from "../components/ui";

const hidden = { includeHiddenElements: true };
const flat = (style) => Object.assign({}, ...[style].flat(3).filter(Boolean));

describe("buttons in motion", () => {
  /* unmount each test's tree before the next: a held Pressable leaves
     its long-press timer behind otherwise */
  afterEach(async () => {
    await cleanup();
    jest.restoreAllMocks();
  });

  test.each([
    ["off", false, true],
    ["on", true, false],
  ])("with Reduce Motion %s, what arrives surges up into place, or is simply there", async (_, still, moves) => {
    // Arrange
    jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(still);

    // Act
    await render(
      <Rise>
        <Text>Here</Text>
      </Rise>,
    );
    await act(async () => {});

    // Assert
    const style = flat(screen.getByTestId("rise", hidden).props.style);
    expect(style.transform !== undefined).toBe(moves);
    if (!moves) expect(style.opacity ?? 1).toBe(1);
  });

  /* last: after a held Pressable, a bare render here finds nothing, even
     with the spring stubbed and the tree cleaned up (cause not found) */
  test("a button springs down while it is held and back up when let go", async () => {
    // Arrange
    const spring = jest.spyOn(Animated, "spring").mockImplementation(() => ({ start: () => {}, stop: () => {} }));
    await render(<Button title="Go" onPress={() => {}} />);
    const button = screen.getByRole("button", { name: "Go" });

    // Act
    fireEvent(button, "pressIn");
    fireEvent(button, "pressOut");

    // Assert
    const to = spring.mock.calls.map(([, config]) => config.toValue);
    expect(to[0]).toBeLessThan(1);
    expect(to[to.length - 1]).toBe(1);
  });
});
