import { AccessibilityInfo, Dimensions } from "react-native";
import { act, fireEvent, screen, within } from "@testing-library/react-native";
import { OPENING_MS } from "../components/HeadlineOpening";
import { ENTER_MS } from "../app/start";
import { LINE } from "../components/crowd/StoppingLine";
import { STUDENT, backToRealTimers, json, mockApi, renderApp } from "../testing/renderApp";

const hidden = { includeHiddenElements: true };
const flat = (style) => Object.assign({}, ...[style].flat(3).filter(Boolean));

describe("the welcome screen at /start", () => {
  test("opening the app signed out shows the welcome, with two ways on", async () => {
    // Arrange and Act
    await renderApp();

    // Assert
    expect(await screen.findByRole("header", { name: "Find your path to the right job" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Get started" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "I already have an account" })).toBeOnTheScreen();
    expect(screen.getAllByTestId("stopping-walker", hidden)).toHaveLength(7);
    expect(screen).toHavePathname("/start");
  });

  test("I already have an account opens the log-in form", async () => {
    // Arrange
    await renderApp({ url: "/start" });

    // Act
    await fireEvent.press(await screen.findByRole("button", { name: "I already have an account" }));

    // Assert
    expect(await screen.findByRole("header", { name: "Welcome back" })).toBeOnTheScreen();
    expect(screen.getByPlaceholderText("you@tulane.edu")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Log in" })).toBeOnTheScreen();
    expect(screen).toHavePathname("/sign-in");
  });

  test("Get started opens making an account", async () => {
    // Arrange
    await renderApp({ url: "/start" });

    // Act
    await fireEvent.press(await screen.findByRole("button", { name: "Get started" }));

    // Assert
    expect(await screen.findByRole("header", { name: "Create your account" })).toBeOnTheScreen();
    expect(screen.getByPlaceholderText("Confirm password")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Create account" })).toBeOnTheScreen();
    expect(screen).toHavePathname("/create-account");
  });

  test("from making an account, Back returns to the welcome", async () => {
    // Arrange
    await renderApp({ url: "/start" });
    await fireEvent.press(await screen.findByRole("button", { name: "Get started" }));

    // Act
    await fireEvent.press(await screen.findByRole("button", { name: "Back" }));

    // Assert
    expect(await screen.findByRole("button", { name: "Get started" })).toBeOnTheScreen();
    expect(screen).toHavePathname("/start");
  });

  test("a signed-in user skips the welcome", async () => {
    // Arrange
    mockApi({ "GET /students/morgan": json({ targetRole: "Investment Banking Analyst", matchPercent: 82 }) });

    // Act
    await renderApp({ session: STUDENT, url: "/start" });

    // Assert
    expect(await screen.findByRole("header", { name: "Investment Banking Analyst" })).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Get started" })).not.toBeOnTheScreen();
  });
});

describe("the welcome's opening", () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(false);
  });
  afterEach(async () => {
    await backToRealTimers();
    jest.restoreAllMocks();
  });

  test("until the headline has finished, there is nobody walking by and nothing to press", async () => {
    // Arrange
    await renderApp({ url: "/start" });
    await act(async () => {});

    // Act
    await act(async () => {
      jest.advanceTimersByTime(OPENING_MS - 100);
    });

    // Assert
    expect(screen.queryAllByTestId("stopping-walker", hidden)).toHaveLength(0);
    expect(screen.queryByRole("button", { name: "Get started" })).not.toBeOnTheScreen();
  });

  test("once the headline and the streetcar have passed, the crowd and the two buttons are in", async () => {
    // Arrange
    await renderApp({ url: "/start" });
    await act(async () => {});

    // Act
    await act(async () => {
      jest.advanceTimersByTime(OPENING_MS + ENTER_MS + 100);
    });

    // Assert
    expect(screen.getAllByTestId("stopping-walker", hidden)).toHaveLength(7);
    expect(screen.getByRole("button", { name: "Get started" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "I already have an account" })).toBeOnTheScreen();
  });

  test("others walk by ahead of the seven who stop, and are off the screen by the time they do", async () => {
    // Arrange
    const { width } = Dimensions.get("window");
    await renderApp({ url: "/start" });
    await act(async () => {});

    // Act
    await act(async () => {
      jest.advanceTimersByTime(OPENING_MS + ENTER_MS + 100);
    });

    // Assert
    const passing = screen.getAllByTestId("passing-walker", hidden);
    expect(passing.length).toBeGreaterThanOrEqual(4);
    for (const walker of passing) expect(flat(walker.props.style).left).toBeGreaterThanOrEqual(width);
  });

  test("the seven who stop wear the colours they were cast in, and only those", async () => {
    // Arrange
    const coloured = LINE.filter((who) => who.skin).length;
    await renderApp({ url: "/start" });
    await act(async () => {});

    // Act
    await act(async () => {
      jest.advanceTimersByTime(OPENING_MS + ENTER_MS + 100);
    });

    // Assert
    expect(screen.getAllByTestId("tint-skin", hidden)).toHaveLength(coloured);
    expect(screen.queryAllByTestId("tint-clothes", hidden)).toHaveLength(LINE.filter((who) => who.clothes).length);
    for (const walker of screen.getAllByTestId("passing-walker", hidden)) {
      expect(within(walker).queryAllByTestId(/^tint-/, hidden)).toHaveLength(0);
    }
  });

  test("once the screen has moved on, the opening is gone and one heading is left", async () => {
    // Arrange
    await renderApp({ url: "/start" });
    await act(async () => {});

    // Act
    await act(async () => {
      jest.advanceTimersByTime(OPENING_MS + ENTER_MS + 1000);
    });

    // Assert
    expect(screen.queryByTestId("headline-opening", hidden)).toBeNull();
    expect(screen.queryAllByRole("header", { name: "Your career starts today", ...hidden })).toHaveLength(0);
    expect(screen.getAllByRole("header", { name: "Find your path to the right job" })).toHaveLength(1);
  });
});

describe("the log-in form", () => {
  test("has no demo links", async () => {
    // Arrange and Act
    await renderApp({ url: "/sign-in" });

    // Assert
    expect(await screen.findByRole("header", { name: "Welcome back" })).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Student demo" })).not.toBeOnTheScreen();
    expect(screen.queryByText("Try a demo:")).not.toBeOnTheScreen();
  });

  test("has the welcome's last frame at the top, the streetcar and the seven in front of it, not the name in letters", async () => {
    // Arrange and Act
    await renderApp({ url: "/sign-in" });

    // Assert
    expect(await screen.findByRole("image", { name: "Streetcar" })).toBeOnTheScreen();
    expect(screen.queryByText("STREETCAR")).not.toBeOnTheScreen();
  });

  test("logging in, the Log in button is the last to arrive", async () => {
    // Arrange and Act
    await renderApp({ url: "/sign-in" });
    await screen.findByRole("header", { name: "Welcome back" });

    // Assert
    const rises = screen.getAllByTestId("rise", hidden);
    expect(within(rises[rises.length - 1]).getByRole("button", { name: "Log in", ...hidden })).toBeTruthy();
  });

  test("making an account has the same frozen frame at the top and the same people framing it", async () => {
    // Arrange and Act
    await renderApp({ url: "/create-account" });

    // Assert
    expect(await screen.findByRole("header", { name: "Create your account" })).toBeOnTheScreen();
    expect(screen.getByRole("image", { name: "Streetcar" })).toBeOnTheScreen();
    expect(screen.getAllByTestId("frozen-person", hidden).length).toBeGreaterThanOrEqual(5);
  });

  test("its frozen frame was baked from the line as it is now (else run scripts/bake_frozen_frame.py)", () => {
    // Arrange
    const baked = require("../../assets/streetcar-frozen.json");

    // Act
    const bakedLine = baked.line;

    // Assert
    expect(bakedLine).toEqual(LINE);
  });
});
