import { AccessibilityInfo, Animated } from "react-native";
import { act, render, screen } from "@testing-library/react-native";
import { TabIcon } from "../components/TabIcon";
import { TAB_ICONS } from "../components/icons";

const hidden = { includeHiddenElements: true };
const view = (focused, name = "home-outline") => <TabIcon name={name} focused={focused} color="#000" size={24} />;

describe("TabIcon", () => {
  afterEach(() => jest.restoreAllMocks());

  test("every tab icon the layouts name has an animated icon, with or without -outline", () => {
    // Arrange
    const names = ["home", "book", "chatbubble", "scroll-text", "briefcase", "sun", "people"];

    // Act
    const found = names.flatMap((n) => [TAB_ICONS[n], TAB_ICONS[n.replace(/-outline$/, "")]]);

    // Assert
    expect(found.every(Boolean)).toBe(true);
  });

  test.each(["sun", "scroll-text", "briefcase"])("the %s icon plays once, for 0.6 s, when its tab is focused", async (name) => {
    // Arrange
    jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(false);
    const timing = jest.spyOn(Animated, "timing");
    await render(view(false, name));
    await act(async () => {});
    timing.mockClear();

    // Act
    await screen.rerender(view(true, name));

    // Assert
    expect(timing).toHaveBeenCalledTimes(1);
    expect(timing.mock.calls[0][1]).toEqual(expect.objectContaining({ duration: 600 }));
  });

  test("renders its glyph, which screen readers skip", async () => {
    // Arrange / Act
    await render(view(false));

    // Assert
    const root = screen.getByTestId("tab-icon", hidden);
    expect(root.props.accessibilityElementsHidden).toBe(true);
    expect(root.props.importantForAccessibility).toBe("no-hide-descendants");
    expect(root.children.length).toBeGreaterThan(0);
  });

  test("becoming focused starts a motion", async () => {
    // Arrange
    jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(false);
    const timing = jest.spyOn(Animated, "timing");
    await render(view(false, "calendar-outline"));
    await act(async () => {});
    timing.mockClear();

    // Act
    await screen.rerender(view(true, "calendar-outline"));

    // Assert
    expect(timing).toHaveBeenCalledTimes(1);
  });

  test("every icon plays without error when focused", async () => {
    // Arrange
    jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(false);
    const timing = jest.spyOn(Animated, "timing");

    // Act
    for (const n of Object.keys(TAB_ICONS)) {
      await render(view(true, n));
      await act(async () => {});
    }

    // Assert
    expect(timing).toHaveBeenCalledTimes(Object.keys(TAB_ICONS).length);
  });

  test("with Reduce Motion on, no motion starts", async () => {
    // Arrange
    const timing = jest.spyOn(Animated, "timing");
    await render(view(false));
    await act(async () => {});

    // Act
    await screen.rerender(view(true));

    // Assert
    expect(timing).not.toHaveBeenCalled();
  });
});
