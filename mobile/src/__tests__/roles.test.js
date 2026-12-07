import { fireEvent, screen } from "@testing-library/react-native";
import { ALUMNI, STUDENT, json, mockApi, renderApp, savedSession } from "../testing/renderApp";

const NO_MOBILE_SIDE = "This account has no mobile screens";

describe("a role with no mobile side", () => {
  test("an alumni account signing in is told so and is not redirected in a loop", async () => {
    // Arrange
    mockApi({ "POST /auth/login": json(ALUMNI) });
    await renderApp({ url: "/sign-in" });
    await fireEvent.changeText(screen.getByPlaceholderText("you@tulane.edu"), "alum@tulane.edu");
    await fireEvent.changeText(screen.getByPlaceholderText("Password"), "streetcar");

    // Act
    await fireEvent.press(screen.getByRole("button", { name: "Log in" }));

    // Assert
    expect(await screen.findByText(NO_MOBILE_SIDE)).toBeOnTheScreen();
    expect(screen).toHavePathname("/");
  });

  test.each([
    ["ALUMNI", ALUMNI],
    ["an unknown role", { ...ALUMNI, role: "REGISTRAR" }],
    ["no role at all", { ...ALUMNI, role: undefined }],
  ])("relaunching with a saved session for %s shows the same screen", async (_, session) => {
    // Arrange and Act
    await renderApp({ session });

    // Assert
    expect(await screen.findByText(NO_MOBILE_SIDE)).toBeOnTheScreen();
    expect(screen).toHavePathname("/");
  });

  test.each(["/student", "/advisor"])("opening %s directly lands on the same screen", async (url) => {
    // Arrange and Act
    await renderApp({ session: ALUMNI, url });

    // Assert
    expect(await screen.findByText(NO_MOBILE_SIDE)).toBeOnTheScreen();
    expect(screen).toHavePathname("/");
  });

  test("Sign out clears the saved session and opens the welcome", async () => {
    // Arrange
    await renderApp({ session: ALUMNI });

    // Act
    await fireEvent.press(await screen.findByRole("button", { name: "Sign out" }));

    // Assert
    expect(await screen.findByRole("button", { name: "I already have an account" })).toBeOnTheScreen();
    expect(screen).toHavePathname("/start");
    expect(screen.queryByText(NO_MOBILE_SIDE)).not.toBeOnTheScreen();
    expect(await savedSession()).toBeNull();
  });

  test("a student still opens the student side", async () => {
    // Arrange
    mockApi({ "GET /students/morgan": json({ targetRole: "Investment Banking Analyst", matchPercent: 82 }) });

    // Act
    await renderApp({ session: STUDENT });

    // Assert
    expect(await screen.findByRole("header", { name: "Investment Banking Analyst" })).toBeOnTheScreen();
    expect(screen).toHavePathname("/student");
  });
});
