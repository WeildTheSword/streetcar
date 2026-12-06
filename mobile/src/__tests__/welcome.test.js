import { AccessibilityInfo } from "react-native";
import { act, fireEvent, screen } from "@testing-library/react-native";
import { STUDENT, json, mockApi, renderApp, backToRealTimers } from "../testing/renderApp";

const PICTURE = "A streetcar racing down its tracks and stopping, printed in dots";
const DRAWN_PICTURE = "A streetcar drawn in ink racing down its tracks and stopping";

describe("the welcome screen", () => {
  test("opening the app signed out goes straight to sign-in", async () => {
    // Arrange and Act
    await renderApp();

    // Assert
    expect(await screen.findByRole("header", { name: "Your career starts today" })).toBeOnTheScreen();
    expect(screen.getByPlaceholderText("you@tulane.edu")).toBeOnTheScreen();
    expect(screen).toHavePathname("/sign-in");
  });

  test("the parked welcome screen still opens at /welcome, with a way on", async () => {
    // Arrange and Act
    await renderApp({ url: "/welcome" });

    // Assert
    expect(await screen.findByRole("header", { name: "Welcome to Streetcar" })).toBeOnTheScreen();
    expect(screen.getByText("Tap to continue")).toBeOnTheScreen();
    expect(screen.getByLabelText(PICTURE)).toBeTruthy();
    expect(screen.queryByPlaceholderText("you@tulane.edu")).not.toBeOnTheScreen();
    expect(screen).toHavePathname("/welcome");
  });

  test("tapping continue opens a sign-in with just the form and the demo links", async () => {
    // Arrange
    await renderApp({ url: "/welcome" });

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

  test("once the streetcar has stopped and its passenger stepped off, the welcome moves on to sign-in by itself", async () => {
    // Arrange
    jest.useFakeTimers();
    jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(false);
    await renderApp({ url: "/welcome" });
    await act(async () => {});
    // the dotted picture is laid out, so its clock (and the story) can start
    await fireEvent(screen.getByLabelText(PICTURE), "layout", {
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
    await renderApp({ url: "/welcome" });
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
    expect(screen.queryByLabelText(PICTURE)).toBeNull();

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
    await renderApp({ url: "/welcome" });
    await act(async () => {});

    // Act
    await act(async () => {
      jest.advanceTimersByTime(20000);
    });

    // Assert
    expect(screen).toHavePathname("/welcome");
    expect(screen.getByRole("header", { name: "Welcome to Streetcar" })).toBeOnTheScreen();
    await backToRealTimers();
  });
});
