import { AccessibilityInfo } from "react-native";
import { act, fireEvent, screen } from "@testing-library/react-native";
import { STUDENT, json, mockApi, renderApp, backToRealTimers } from "../testing/renderApp";

const PICTURE = "A St. Charles streetcar coming up the avenue under the oaks, sketched in pencil, washed with watercolour at its stop";
const DOTS_PICTURE = "A streetcar racing down its tracks and stopping, printed in dots";
const DRAWN_PICTURE = "A streetcar drawn in ink racing down its tracks and stopping";

describe("the welcome screen", () => {
  test("opening the app signed out shows only the streetcar, full screen, with no words over it, and a way on", async () => {
    // Arrange and Act
    await renderApp();

    // Assert
    expect(await screen.findByLabelText(PICTURE)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Continue to sign in" })).toBeOnTheScreen();
    expect(screen.queryByRole("header", { name: "Welcome to Streetcar" })).not.toBeOnTheScreen();
    expect(screen.queryByText("Tap to continue")).not.toBeOnTheScreen();
    expect(screen.queryByPlaceholderText("you@tulane.edu")).not.toBeOnTheScreen();
    expect(screen).toHavePathname("/welcome");
  });

  test("tapping continue opens a sign-in with just the form and the demo links", async () => {
    // Arrange
    await renderApp();

    // Act
    await fireEvent.press(await screen.findByRole("button", { name: "Continue to sign in" }));

    // Assert
    expect(await screen.findByPlaceholderText("you@tulane.edu")).toBeOnTheScreen();
    expect(screen.getByPlaceholderText("Password")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Student demo" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Advisor demo" })).toBeOnTheScreen();
    expect(screen.queryByText("Tulane University Pilot")).not.toBeOnTheScreen();
    expect(screen.queryByText(/Server:/)).not.toBeOnTheScreen();
    expect(screen).toHavePathname("/sign-in");
  });

  test("a demo link signs that account in", async () => {
    // Arrange
    mockApi({
      "POST /auth/login": json(STUDENT),
      "GET /students/morgan": json({ targetRole: "Investment Banking Analyst", matchPercent: 82 }),
    });
    await renderApp({ url: "/sign-in" });

    // Act
    await fireEvent.press(await screen.findByRole("button", { name: "Student demo" }));

    // Assert
    expect(await screen.findByText("Investment Banking Analyst")).toBeOnTheScreen();
  });

  test("a signed-in user skips the welcome", async () => {
    // Arrange
    mockApi({ "GET /students/morgan": json({ targetRole: "Investment Banking Analyst", matchPercent: 82 }) });

    // Act
    await renderApp({ session: STUDENT, url: "/welcome" });

    // Assert
    expect(await screen.findByText("Investment Banking Analyst")).toBeOnTheScreen();
    expect(screen.queryByRole("header", { name: "Welcome to Streetcar" })).not.toBeOnTheScreen();
  });

  test("the St. Charles streetcar reaches its stop, fills with colour, and the welcome moves on to sign-in in about five seconds", async () => {
    // Arrange
    jest.useFakeTimers();
    jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(false);
    await renderApp();
    await act(async () => {});
    await fireEvent(screen.getByLabelText(PICTURE), "layout", {
      nativeEvent: { layout: { width: 400, height: 860 } },
    });

    // Act
    for (let i = 0; i < 9; i++) {
      await act(async () => {
        jest.advanceTimersByTime(500);
      });
    }
    expect(screen).toHavePathname("/welcome");
    for (let i = 0; i < 3; i++) {
      await act(async () => {
        jest.advanceTimersByTime(500);
      });
    }

    // Assert
    expect(screen).toHavePathname("/sign-in");
    await backToRealTimers();
  });

  test("in the dotted look, once the streetcar has stopped and its passenger stepped off, the welcome moves on by itself", async () => {
    // Arrange
    jest.useFakeTimers();
    jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(false);
    await renderApp({ url: "/welcome?look=dots" });
    await act(async () => {});
    // the dotted picture is laid out, so its clock (and the story) can start
    await fireEvent(screen.getByLabelText(DOTS_PICTURE), "layout", {
      nativeEvent: { layout: { width: 400, height: 860 } },
    });
    expect(screen).toHavePathname("/welcome");

    // Act: step the clock, so each stage's state lands before the next
    for (let i = 0; i < 24; i++) {
      await act(async () => {
        jest.advanceTimersByTime(500);
      });
    }

    // Assert
    expect(screen).toHavePathname("/sign-in");
    await backToRealTimers();
  });

  test("before its picture has shown, the welcome does not move on", async () => {
    // Arrange
    jest.useFakeTimers();
    jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(false);
    await renderApp();
    await act(async () => {});

    // Act
    await act(async () => {
      jest.advanceTimersByTime(20000);
    });

    // Assert
    expect(screen).toHavePathname("/welcome");
    await backToRealTimers();
  });

  test("the drawn look tells the same story and moves on to sign-in by itself", async () => {
    // Arrange
    jest.useFakeTimers();
    jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(false);
    await renderApp({ url: "/welcome?look=drawn" });
    await act(async () => {});
    await fireEvent(screen.getByLabelText(DRAWN_PICTURE), "layout", {
      nativeEvent: { layout: { width: 400, height: 860 } },
    });
    expect(screen.queryByLabelText(DOTS_PICTURE)).toBeNull();

    // Act
    for (let i = 0; i < 16; i++) {
      await act(async () => {
        jest.advanceTimersByTime(500);
      });
    }

    // Assert
    expect(screen).toHavePathname("/sign-in");
    await backToRealTimers();
  });

  test("under Reduce Motion the drawn look holds still and waits for a tap", async () => {
    // Arrange
    jest.useFakeTimers();
    await renderApp({ url: "/welcome?look=drawn" });
    await act(async () => {});
    await fireEvent(screen.getByLabelText(DRAWN_PICTURE), "layout", {
      nativeEvent: { layout: { width: 400, height: 860 } },
    });

    // Act
    await act(async () => {
      jest.advanceTimersByTime(20000);
    });

    // Assert
    expect(screen).toHavePathname("/welcome");
    expect(screen.getByRole("header", { name: "Welcome to Streetcar" })).toBeOnTheScreen();
    await backToRealTimers();
  });

  test("under Reduce Motion the welcome waits for a tap", async () => {
    // Arrange
    jest.useFakeTimers();
    await renderApp();
    await act(async () => {});

    // Act
    await act(async () => {
      jest.advanceTimersByTime(20000);
    });

    // Assert
    expect(screen).toHavePathname("/welcome");
    expect(screen.getByRole("button", { name: "Continue to sign in" })).toBeOnTheScreen();
    await backToRealTimers();
  });

  test("in the dotted look the title still rises", async () => {
    // Arrange
    jest.useFakeTimers();

    // Act
    await renderApp({ url: "/welcome?look=dots" });
    await act(async () => {});

    // Assert
    expect(screen.getByRole("header", { name: "Welcome to Streetcar" })).toBeOnTheScreen();
    await backToRealTimers();
  });

});
