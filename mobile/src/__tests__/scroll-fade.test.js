import { AccessibilityInfo, Text } from "react-native";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { ScrollFade } from "../components/ScrollFade";

const hidden = { includeHiddenElements: true };

async function open({ content, reduceMotion = false }) {
  jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(reduceMotion);
  await render(
    <ScrollFade>
      <Text>Intro to Databases</Text>
      <Text>Data Structures</Text>
    </ScrollFade>,
  );
  await act(async () => {});
  const area = screen.getByTestId("scroll-fade", hidden);
  await act(async () => {
    fireEvent(area, "layout", { nativeEvent: { layout: { x: 0, y: 0, width: 342, height: 380 } } });
  });
  await act(async () => {
    fireEvent(area, "contentSizeChange", 342, content);
  });
}

describe("ScrollFade", () => {
  afterEach(() => jest.restoreAllMocks());

  test("holds its children where they can be reached", async () => {
    // Arrange
    jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(false);

    // Act
    await render(
      <ScrollFade>
        <Text>Intro to Databases</Text>
        <Text>Data Structures</Text>
      </ScrollFade>,
    );
    await act(async () => {});

    // Assert
    expect(screen.getByText("Intro to Databases")).toBeOnTheScreen();
    expect(screen.getByText("Data Structures")).toBeOnTheScreen();
  });

  test("fades both edges when there is more to scroll, and screen readers skip them", async () => {
    // Arrange / Act
    await open({ content: 600 });

    // Assert
    const top = screen.getByTestId("scroll-fade-top", hidden);
    expect(top.props.accessibilityElementsHidden).toBe(true);
    expect(screen.getByTestId("scroll-fade-bottom", hidden)).toBeTruthy();
  });

  test("shows no edges when the content fits", async () => {
    // Arrange / Act
    await open({ content: 200 });

    // Assert
    expect(screen.queryByTestId("scroll-fade-top", hidden)).toBeNull();
    expect(screen.queryByTestId("scroll-fade-bottom", hidden)).toBeNull();
  });

  test("with Reduce Motion on, the edges still fade", async () => {
    // Arrange / Act
    await open({ content: 600, reduceMotion: true });

    // Assert
    expect(screen.getByTestId("scroll-fade-top", hidden)).toBeTruthy();
    expect(screen.getByText("Data Structures")).toBeOnTheScreen();
  });
});
