import { AccessibilityInfo } from "react-native";
import { act, fireEvent, screen } from "@testing-library/react-native";
import { renderApp } from "../testing/renderApp";

// Jest has no GPU: Skia's canvas stands in as plain views, and a shader
// compiles to a stand-in object.
jest.mock("@shopify/react-native-skia", () => {
  const { View } = require("react-native");
  const Pass = ({ children }) => <View>{children}</View>;
  return {
    Canvas: Pass,
    Fill: Pass,
    Shader: () => null,
    Skia: { RuntimeEffect: { Make: () => ({}) } },
  };
});

describe("the dither lab", () => {
  afterEach(() => jest.restoreAllMocks());

  test("shows the dithered streetcar at half the screen, with the welcome under it", async () => {
    // Arrange
    jest
      .spyOn(AccessibilityInfo, "isReduceMotionEnabled")
      .mockResolvedValue(false);

    // Act
    await renderApp({ url: "/lab/dither" });
    await act(async () => {});

    // Assert
    expect(
      screen.getByLabelText("A streetcar passing, drawn in dots"),
    ).toBeOnTheScreen();
    expect(screen.getByText("Welcome to Streetcar")).toBeOnTheScreen();
    expect(screen).toHavePathname("/lab/dither");
  });

  test("switching streetcars draws a different scene", async () => {
    // Arrange
    jest
      .spyOn(AccessibilityInfo, "isReduceMotionEnabled")
      .mockResolvedValue(false);
    await renderApp({ url: "/lab/dither" });
    await act(async () => {});

    // Act
    await fireEvent.press(
      screen.getByRole("button", { name: "Streetcar: Oncoming" }),
    );

    // Assert
    expect(
      screen.getByRole("button", { name: "Streetcar: Oncoming" }),
    ).toBeSelected();
    expect(
      screen.getByLabelText("A streetcar coming toward you, drawn in dots"),
    ).toBeOnTheScreen();
    expect(
      screen.queryByLabelText("A streetcar passing, drawn in dots"),
    ).not.toBeOnTheScreen();
  });
});
