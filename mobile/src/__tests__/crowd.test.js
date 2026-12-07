import { AccessibilityInfo } from "react-native";
import { act, render, screen } from "@testing-library/react-native";
import { Crowd, WALKERS } from "../components/crowd";
import { LINE } from "../components/crowd/StoppingLine";
import { backToRealTimers, renderApp } from "../testing/renderApp";

const hidden = { includeHiddenElements: true };
const pictures = () => screen.getAllByTestId("walker-picture", hidden).map((picture) => picture.props.source);
const flat = (style) => Object.assign({}, ...[style].flat(3).filter(Boolean));
const mirror = (walker) => flat(walker.props.style).transform.find((t) => "scaleX" in t).scaleX;

describe("Crowd", () => {
  afterEach(() => jest.restoreAllMocks());

  test("draws a crowd of walkers that screen readers skip", async () => {
    // Arrange
    jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(true);

    // Act
    await render(<Crowd count={9} />);
    await act(async () => {});

    // Assert
    const crowd = screen.getByTestId("crowd", hidden);
    expect(crowd.props.accessibilityElementsHidden).toBe(true);
    expect(screen.getAllByTestId("walker", hidden)).toHaveLength(9);
  });

  test("in a line, everyone is one size and stands on one baseline, all walking the same way", async () => {
    // Arrange
    jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(true);

    // Act
    await render(<Crowd count={12} height={150} line />);
    await act(async () => {});

    // Assert
    const walkers = screen.getAllByTestId("walker", hidden).map((walker) => flat(walker.props.style));
    expect(new Set(walkers.map((w) => w.top)).size).toBe(1);
    expect(new Set(walkers.map((w) => w.height))).toEqual(new Set([150]));
    const facing = screen.getAllByTestId("walker-facing", hidden).map(mirror);
    expect(facing).toEqual(Array(12).fill(1));
  });

  test("scattered, as by default, some walk well above the rest", async () => {
    // Arrange
    jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(true);
    let n = 0;
    jest.spyOn(Math, "random").mockImplementation(() => (n++ * 0.37) % 1);

    // Act
    await render(<Crowd count={10} height={150} />);
    await act(async () => {});

    // Assert
    const tops = screen.getAllByTestId("walker", hidden).map((walker) => flat(walker.props.style).top);
    expect(Math.max(...tops) - Math.min(...tops)).toBeGreaterThan(150 * 0.3);
  });

  test("nobody is in the crowd twice, even when it asks for more people than there are", async () => {
    // Arrange
    const walkerPictures = WALKERS.map((person) => person.picture);

    // Act
    await render(<Crowd count={40} />);
    await act(async () => {});

    // Assert
    const drawn = pictures();
    expect(drawn).toHaveLength(WALKERS.length);
    expect(new Set(drawn).size).toBe(drawn.length);
    for (const picture of drawn) expect(walkerPictures).toContain(picture);
  });

  test.each([
    ["left", 0.9, -1],
    ["right", 0.1, 1],
  ])("walking %s, every walker is turned to look that way", async (_, random, scaleX) => {
    // Arrange
    jest.spyOn(Math, "random").mockReturnValue(random);

    // Act
    await render(<Crowd count={11} />);
    await act(async () => {});

    // Assert
    const walkers = screen.getAllByTestId("walker-facing", hidden);
    expect(walkers).toHaveLength(11);
    expect(walkers.map(mirror)).toEqual(Array(11).fill(scaleX));
  });

  test("the turn is kept off the native-driven transform, so a recast walker cannot keep the last one's mirror", async () => {
    // Arrange
    jest.spyOn(Math, "random").mockReturnValue(0.9);

    // Act
    await render(<Crowd count={5} />);
    await act(async () => {});

    // Assert
    for (const walker of screen.getAllByTestId("walker", hidden)) {
      expect(flat(walker.props.style).transform.map((t) => Object.keys(t)[0])).toEqual(["translateX"]);
    }
  });

  test("with Reduce Motion on, nobody steps", async () => {
    // Arrange
    jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(true);

    // Act
    await render(<Crowd count={5} />);
    await act(async () => {});

    // Assert
    for (const body of screen.getAllByTestId("walker-body", hidden)) {
      expect(flat(body.props.style).transform).toBeUndefined();
    }
  });

  test("with Reduce Motion off, everyone steps: bob, lean, and settle", async () => {
    // Arrange
    jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(false);

    // Act
    await render(<Crowd count={5} />);
    await act(async () => {});

    // Assert
    for (const body of screen.getAllByTestId("walker-body", hidden)) {
      const steps = flat(body.props.style).transform.map((t) => Object.keys(t)[0]);
      expect(steps).toEqual(["translateY", "rotate", "scaleX", "scaleY"]);
    }
  });

  test("sign-in has people standing frozen around its form, none of them walking, nobody from the logo", async () => {
    // Arrange
    const inLogo = LINE.map((who) => who.id);

    // Act
    await renderApp({ url: "/sign-in" });

    // Assert
    expect(await screen.findByRole("header", { name: "Welcome back" })).toBeOnTheScreen();
    expect(screen.queryByTestId("crowd", hidden)).toBeNull();
    const frozen = screen.getAllByTestId("frozen-person", hidden).map((person) => person.props.nativeID);
    expect(frozen.length).toBeGreaterThanOrEqual(5);
    for (const id of frozen) expect(inLogo).not.toContain(Number(id));
  });
});

describe("the crowd walking", () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(async () => {
    await backToRealTimers();
    jest.restoreAllMocks();
  });

  test("as walkers cross and new ones come on, nobody is ever on the screen twice", async () => {
    // Arrange
    jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(false);
    await render(<Crowd count={11} />);
    await act(async () => {});
    const opening = pictures();
    const repeats = [];

    // Act
    for (let second = 0; second < 40; second += 1) {
      await act(async () => {
        jest.advanceTimersByTime(1000);
      });
      const drawn = pictures();
      if (new Set(drawn).size !== drawn.length) repeats.push(second);
    }

    // Assert
    expect(repeats).toEqual([]);
    expect(pictures()).not.toEqual(opening);
  });
});
