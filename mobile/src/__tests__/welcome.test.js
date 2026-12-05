import { fireEvent, screen } from "@testing-library/react-native";
import { STUDENT, json, mockApi, renderApp } from "../testing/renderApp";

describe("the welcome screen", () => {
  test("opening the app signed out shows only the welcome and a way on", async () => {
    // Arrange and Act
    await renderApp();

    // Assert
    expect(await screen.findByText("Welcome to Streetcar")).toBeOnTheScreen();
    expect(screen.getByText("Tap to continue")).toBeOnTheScreen();
    expect(screen.getByLabelText(/streetcar drawn in characters/i, { includeHiddenElements: true })).toBeTruthy();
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
    expect(screen.queryByText("Welcome to Streetcar")).not.toBeOnTheScreen();
  });
});
