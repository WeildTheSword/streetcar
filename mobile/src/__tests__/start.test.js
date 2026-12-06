import { AccessibilityInfo } from "react-native";
import { act, fireEvent, screen } from "@testing-library/react-native";
import { OPENING_MS } from "../components/HeadlineOpening";
import { ENTER_MS } from "../app/start";
import { STUDENT, backToRealTimers, json, mockApi, renderApp } from "../testing/renderApp";

const hidden = { includeHiddenElements: true };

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
    expect(screen.queryByPlaceholderText("Password")).not.toBeOnTheScreen();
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
    expect(await screen.findByText("Investment Banking Analyst")).toBeOnTheScreen();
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
});
