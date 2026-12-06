import { AccessibilityInfo } from "react-native";
import { act, render, screen, within } from "@testing-library/react-native";
import { Crowd, WALKERS } from "../components/crowd";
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

  test("every walker has two legs, each a thigh with a knee in it", async () => {
    // Arrange
    jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(false);

    // Act
    await render(<Crowd count={7} />);
    await act(async () => {});

    // Assert
    for (const walker of screen.getAllByTestId("walker", hidden)) {
      const legs = within(walker).getAllByTestId("walker-leg", hidden);
      expect(legs).toHaveLength(2);
      for (const leg of legs) expect(within(leg).getAllByTestId("walker-knee", hidden)).toHaveLength(1);
    }
  });

  test("the legs are inside the turn, so they walk the way the person faces", async () => {
    // Arrange
    jest.spyOn(Math, "random").mockReturnValue(0.9);

    // Act
    await render(<Crowd count={5} />);
    await act(async () => {});

    // Assert
    for (const facing of screen.getAllByTestId("walker-facing", hidden)) {
      expect(mirror(facing)).toBe(-1);
      expect(within(facing).getAllByTestId("walker-leg", hidden)).toHaveLength(2);
      expect(within(facing).getByTestId("walker-picture", hidden)).toBeTruthy();
    }
  });

  test("with Reduce Motion on, everyone stands on two straight legs", async () => {
    // Arrange
    jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(true);

    // Act
    await render(<Crowd count={5} />);
    await act(async () => {});

    // Assert
    const joints = [
      ...screen.getAllByTestId("walker-leg", hidden),
      ...screen.getAllByTestId("walker-knee", hidden),
      ...screen.getAllByTestId("walker-hips", hidden),
    ];
    expect(joints).toHaveLength(5 * 2 + 5 * 2 + 5);
    for (const joint of joints) expect(flat(joint.props.style).transform).toBeUndefined();
  });

  test("with Reduce Motion off, the thighs and knees turn with the stride", async () => {
    // Arrange
    jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(false);

    // Act
    await render(<Crowd count={5} />);
    await act(async () => {});

    // Assert
    const joints = [...screen.getAllByTestId("walker-leg", hidden), ...screen.getAllByTestId("walker-knee", hidden)];
    for (const joint of joints) {
      expect(flat(joint.props.style).transform.map((t) => Object.keys(t)[0])).toEqual(["rotate"]);
    }
  });

  test("sign-in opens on the rolling headline, with the crowd walking by", async () => {
    // Arrange and Act
    await renderApp({ url: "/sign-in" });

    // Assert
    expect(await screen.findByRole("header", { name: "Your career starts today" })).toBeOnTheScreen();
    expect(screen.getByTestId("crowd", hidden)).toBeTruthy();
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
