import { AccessibilityInfo } from "react-native";
import { act, render, screen } from "@testing-library/react-native";
import { HeadlineOpening, OPENING_MS } from "../components/HeadlineOpening";
import { backToRealTimers } from "../testing/renderApp";

const hidden = { includeHiddenElements: true };
const flat = (style) => Object.assign({}, ...[style].flat(3).filter(Boolean));
const shown = (testID) => screen.getAllByTestId(testID, hidden).map((word) => flat(word.props.style).opacity);

describe("HeadlineOpening", () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(async () => {
    await backToRealTimers();
    jest.restoreAllMocks();
  });

  test("is read out as one heading, whatever the words are cut into", async () => {
    // Arrange
    jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(true);

    // Act
    await render(<HeadlineOpening />);
    await act(async () => {});

    // Assert
    expect(screen.getByRole("header", { name: "Your career starts today" })).toBeOnTheScreen();
  });

  test("plays out before it says it has finished, then says so once", async () => {
    // Arrange
    jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(false);
    const onDone = jest.fn();
    await render(<HeadlineOpening onDone={onDone} />);
    await act(async () => {});

    // Act
    await act(async () => {
      jest.advanceTimersByTime(OPENING_MS - 50);
    });
    const early = onDone.mock.calls.length;
    await act(async () => {
      jest.advanceTimersByTime(5000);
    });

    // Assert
    expect(early).toBe(0);
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(onDone).toHaveBeenCalledWith({ still: false });
  });

  test("starts every word, and TODAY., hidden", async () => {
    // Arrange
    jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(false);

    // Act
    await render(<HeadlineOpening />);
    await act(async () => {});

    // Assert
    expect(shown("headline-word")).toEqual([0, 0, 0]);
    expect(shown("headline-today")).toEqual([0, 0, 0, 0, 0, 0]);
  });

  test("under Reduce Motion the whole line is there at once, and it is finished straight away", async () => {
    // Arrange
    jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(true);
    const onDone = jest.fn();

    // Act
    await render(<HeadlineOpening onDone={onDone} />);
    await act(async () => {});

    // Assert
    expect(shown("headline-word")).toEqual([1, 1, 1]);
    expect(shown("headline-today")).toEqual([1, 1, 1, 1, 1, 1]);
    expect(onDone).toHaveBeenCalledWith({ still: true });
  });
});
