import { Alert } from "react-native";
import { fireEvent, screen } from "@testing-library/react-native";
import { ALUMNI, STUDENT, backToRealTimers, json, mockApi, renderApp, savedSession } from "../testing/renderApp";

const NO_MOBILE_SIDE = "This account has no mobile screens";
const ALUM_ACCOUNT = {
  name: "Rachel Stone",
  role: "ALUMNI",
  email: "rachel@tulane.edu",
  appointments: [],
  conversations: [],
  alumni: { school: "Tulane", gradYear: 2019, currentRole: "Analyst", city: "New York" },
};
const ALUM_ROUTES = { "GET /account": json(ALUM_ACCOUNT), "GET /me/character": json(null, 204) };
const EMPTY_INBOX = "No messages yet. Choose New message to start one.";

afterEach(async () => {
  await backToRealTimers();
});

describe("the alumni side", () => {
  test("an alum signing in lands on Messages, the alumni landing", async () => {
    // Arrange
    mockApi({ "POST /auth/login": json({ ...ALUMNI, displayName: "Rachel Stone" }), ...ALUM_ROUTES });
    await renderApp({ url: "/sign-in" });
    await fireEvent.changeText(screen.getByPlaceholderText("you@tulane.edu"), "rachel@tulane.edu");
    await fireEvent.changeText(screen.getByPlaceholderText("Password"), "streetcar");

    // Act
    await fireEvent.press(screen.getByRole("button", { name: "Log in" }));

    // Assert
    expect(await screen.findByText(EMPTY_INBOX)).toBeOnTheScreen();
    expect(screen).toHavePathname("/alumni");
  });

  test("the Me tab holds the account: what is on file, without what is only for students", async () => {
    // Arrange
    mockApi(ALUM_ROUTES);

    // Act
    await renderApp({ session: { ...ALUMNI, displayName: "Rachel Stone" }, url: "/alumni/me" });

    // Assert
    expect(await screen.findByText("rachel@tulane.edu")).toBeOnTheScreen();
    expect(screen.getByText("Rachel Stone")).toBeOnTheScreen();
    expect(screen.getByText("Alumni")).toBeOnTheScreen();
    expect(screen.getByText("Analyst")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Change your character" })).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Retake fingerprint" })).not.toBeOnTheScreen();
  });

  test("an alum with no character yet goes to /character first", async () => {
    // Arrange
    mockApi({ "GET /me/character": json(null, 204) });

    // Act
    await renderApp({ session: { ...ALUMNI, hasCharacter: false } });

    // Assert
    expect(await screen.findByRole("header", { name: "Make your character" })).toBeOnTheScreen();
    expect(screen).toHavePathname("/character");
  });

  test("the alumni tabs send a student back to their own side", async () => {
    // Arrange
    mockApi({ "GET /students/morgan": json({ targetRole: "Investment Banking Analyst", matchPercent: 82 }) });

    // Act
    await renderApp({ session: STUDENT, url: "/alumni" });

    // Assert
    expect(await screen.findByRole("header", { name: "Investment Banking Analyst" })).toBeOnTheScreen();
    expect(screen).toHavePathname("/student");
  });

  test.each(["/student", "/advisor"])("an alum opening %s lands back on the alumni Messages", async (url) => {
    // Arrange
    mockApi(ALUM_ROUTES);

    // Act
    await renderApp({ session: ALUMNI, url });

    // Assert
    expect(await screen.findByText(EMPTY_INBOX)).toBeOnTheScreen();
    expect(screen).toHavePathname("/alumni");
  });

  test("Sign out clears the saved session and opens the welcome", async () => {
    // Arrange
    mockApi(ALUM_ROUTES);
    jest.spyOn(Alert, "alert").mockImplementation((_title, _message, buttons) =>
      buttons.find((button) => button.text === "Sign out").onPress(),
    );
    await renderApp({ session: ALUMNI, url: "/alumni/me" });

    // Act
    await fireEvent.press(await screen.findByRole("button", { name: "Sign out" }));

    // Assert
    expect(await screen.findByRole("button", { name: "I already have an account" })).toBeOnTheScreen();
    expect(screen).toHavePathname("/start");
    expect(await savedSession()).toBeNull();
  });
});

describe("a role with no mobile side", () => {
  test.each([
    ["an unknown role", { ...ALUMNI, role: "REGISTRAR" }],
    ["no role at all", { ...ALUMNI, role: undefined }],
  ])("relaunching with a saved session for %s shows the dead end", async (_, session) => {
    // Arrange and Act
    await renderApp({ session });

    // Assert
    expect(await screen.findByText(NO_MOBILE_SIDE)).toBeOnTheScreen();
    expect(screen).toHavePathname("/");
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
