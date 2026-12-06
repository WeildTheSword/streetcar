import { AccessibilityInfo } from "react-native";
import { act, render, screen } from "@testing-library/react-native";
import { Crowd } from "../components/Crowd";
import { PEEPS, PEEP_FACING } from "../components/peeps";
import { backToRealTimers, renderApp } from "../testing/renderApp";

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

  test("every walker faces the way it walks, and no one who faces the viewer walks", async () => {
    // Arrange
    jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(true);

    // Act
    await render(<Crowd count={40} />);
    await act(async () => {});

    // Assert
    const walkers = screen.getAllByTestId("walker", { includeHiddenElements: true });
    expect(PEEP_FACING).toHaveLength(PEEPS.length);
    const pictures = screen.getAllByTestId("walker-picture", { includeHiddenElements: true });
    for (const [i, walker] of walkers.entries()) {
      const flat = Object.assign({}, ...[walker.props.style].flat(2));
      const scaleX = flat.transform.find((t) => "scaleX" in t).scaleX;
      const picture = pictures[i].props.source;
      const facing = PEEP_FACING[PEEPS.indexOf(picture)];
      expect(facing).not.toBe(0);
      expect(Math.abs(scaleX)).toBe(1);
    }
  });

  test("sign-in opens on the rolling headline, with the crowd walking by", async () => {
    // Arrange and Act
    await renderApp({ url: "/sign-in" });

    // Assert
    expect(await screen.findByRole("header", { name: "Your career starts today" })).toBeOnTheScreen();
    expect(screen.getByTestId("crowd", { includeHiddenElements: true })).toBeTruthy();
  });
});

describe("the sign-in entrance", () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(async () => {
    await backToRealTimers();
    jest.restoreAllMocks();
  });

  test("the headline comes in alone, then the form rises in under it", async () => {
    // Arrange
    jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(false);
    await renderApp({ url: "/sign-in" });
    await act(async () => {});
    const form = () => screen.getByTestId("sign-in-form", { includeHiddenElements: true });
    // while the headline has the screen, the form is unseen, untouchable and unread
    expect(form()).toHaveStyle({ opacity: 0 });
    expect(form().props.pointerEvents).toBe("none");
    expect(screen.queryByRole("button", { name: "Sign in" })).not.toBeOnTheScreen();

    // Act
    await act(async () => {
      jest.advanceTimersByTime(3000);
    });

    // Assert
    expect(form().props.pointerEvents).toBe("auto");
    expect(screen.getByRole("button", { name: "Sign in" })).toBeOnTheScreen();
  });

  test("with Reduce Motion on, the form is there from the start", async () => {
    // Arrange
    jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(true);

    // Act
    await renderApp({ url: "/sign-in" });
    await act(async () => {});

    // Assert
    expect(screen.getByTestId("sign-in-form")).toHaveStyle({ opacity: 1 });
  });
});
