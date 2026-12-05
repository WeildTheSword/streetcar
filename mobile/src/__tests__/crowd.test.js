import { AccessibilityInfo } from "react-native";
import { act, render, screen } from "@testing-library/react-native";
import { Crowd } from "../components/Crowd";
import { renderApp } from "../testing/renderApp";

describe("Crowd", () => {
  afterEach(() => jest.restoreAllMocks());

  test("draws a crowd of walkers that screen readers skip", async () => {
    // Arrange
    jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(true);

    // Act
    await render(<Crowd count={9} />);
    await act(async () => {});

    // Assert
    const crowd = screen.getByTestId("crowd", { includeHiddenElements: true });
    expect(crowd.props.accessibilityElementsHidden).toBe(true);
    expect(screen.getAllByTestId("walker", { includeHiddenElements: true })).toHaveLength(9);
  });

  test("sign-in opens on the rolling headline, with the crowd walking by", async () => {
    // Arrange and Act
    await renderApp({ url: "/sign-in" });

    // Assert
    expect(await screen.findByRole("header", { name: "Your career starts today" })).toBeOnTheScreen();
    expect(screen.getByTestId("crowd", { includeHiddenElements: true })).toBeTruthy();
  });
});
