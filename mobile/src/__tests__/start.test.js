import { AccessibilityInfo } from "react-native";
import { act, fireEvent, screen } from "@testing-library/react-native";
import { OPENING_MS } from "../components/HeadlineOpening";
import { STUDENT, backToRealTimers, json, mockApi, renderApp } from "../testing/renderApp";

const hidden = { includeHiddenElements: true };

describe("the welcome screen at /start", () => {
  test("opening the app signed out shows the welcome, with two ways on", async () => {
    // Arrange and Act
    await renderApp();

    // Assert
    expect(await screen.findByRole("header", { name: "Your career starts today" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Get started" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "I already have an account" })).toBeOnTheScreen();
    expect(screen.getByTestId("crowd", hidden)).toBeTruthy();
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

  test("a demo link on the welcome signs that account in", async () => {
    // Arrange
    mockApi({
      "POST /auth/login": json(STUDENT),
      "GET /students/morgan": json({ targetRole: "Investment Banking Analyst", matchPercent: 82 }),
    });
    await renderApp({ url: "/start" });

    // Act
    await fireEvent.press(await screen.findByRole("button", { name: "Student demo" }));

    // Assert
    expect(await screen.findByText("Investment Banking Analyst")).toBeOnTheScreen();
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
    expect(screen.queryByTestId("crowd", hidden)).toBeNull();
    expect(screen.queryByRole("button", { name: "Get started" })).not.toBeOnTheScreen();
  });

  test("once the headline has finished, the crowd and the two buttons come in", async () => {
    // Arrange
    await renderApp({ url: "/start" });
    await act(async () => {});

    // Act
    await act(async () => {
      jest.advanceTimersByTime(OPENING_MS + 1000);
    });

    // Assert
    expect(screen.getByTestId("crowd", hidden)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Get started" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "I already have an account" })).toBeOnTheScreen();
  });

  test("once the screen has moved on, the opening is gone and one heading is left", async () => {
    // Arrange
    await renderApp({ url: "/start" });
    await act(async () => {});

    // Act
    await act(async () => {
      jest.advanceTimersByTime(OPENING_MS + 2000);
    });

    // Assert
    expect(screen.queryByTestId("headline-opening", hidden)).toBeNull();
    expect(screen.getAllByRole("header", { name: "Your career starts today" })).toHaveLength(1);
  });
});
