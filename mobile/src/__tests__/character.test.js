import { StyleSheet } from "react-native";
import { fireEvent, screen, within } from "@testing-library/react-native";
import { randomCharacter } from "../components/character/palette";
import { CHARACTER_SAVE_ERROR } from "../lib/useCharacter";
import { ADVISOR, STUDENT, backToRealTimers, bodiesSent, json, mockApi, renderApp, savedSession } from "../testing/renderApp";

/* the random start and Shuffle are chosen here, so each test knows what it will see */
jest.mock("../components/character/palette", () => ({
  ...jest.requireActual("../components/character/palette"),
  randomCharacter: jest.fn(),
}));

const FIRST = { peepId: 105, skin: "#ebc5e6", clothes: null };
const SHUFFLED = { peepId: 42, skin: "#926349", clothes: "#bfe8cf" };
const SAVED = { peepId: 23, skin: "#cf9a7a", clothes: "#c9cff5" };

const NEW_STUDENT = { ...STUDENT, onboarded: false, hasCharacter: false };
const MORGAN = { name: "Morgan Lee", targetRole: "Investment Banking Analyst", transcript: [] };
const PORTAL = {
  id: "morgan",
  targetRole: "Investment Banking Analyst",
  matchPercent: 82,
  matchBasis: "Matched on coursework and GPA.",
  adjacentPaths: [],
  weeklyActions: [],
  firms: [{ name: "Evercore", mark: "EV", subtitle: "New York", favorite: true }],
  courses: [],
};
const ACCOUNT = {
  name: "Morgan Lee",
  role: "STUDENT",
  email: "morgan@tulane.edu",
  classYear: 2027,
  submissionCount: 0,
  appointments: [],
  conversations: [],
};

beforeEach(() => {
  randomCharacter.mockReturnValueOnce(FIRST).mockReturnValue(SHUFFLED);
});

afterEach(async () => {
  await backToRealTimers();
});

const preview = () => screen.getByTestId("character-preview");
const tint = (part) => StyleSheet.flatten(screen.getByTestId(`character-preview-${part}`).props.style).tintColor;

describe("making a character", () => {
  test("a new student lands on the character screen before onboarding, on a person chosen at random", async () => {
    // Arrange
    mockApi({ "GET /me/character": json(null, 204), "GET /students/morgan": json(MORGAN) });

    // Act
    await renderApp({ session: NEW_STUDENT });

    // Assert
    expect(await screen.findByRole("header", { name: "Make your character" })).toBeOnTheScreen();
    expect(screen.queryByRole("header", { name: "Load your student profile" })).toBeNull();
    expect(preview().props.nativeID).toBe("105");
    expect(tint("skin")).toBe("#ebc5e6");
    expect(screen.queryByTestId("character-preview-clothes")).toBeNull();
    expect(screen.getAllByRole("radio", { name: /^Person / })).toHaveLength(25);
    expect(screen.getByTestId("person-105")).toBeSelected();
  });

  test("an advisor with no character is sent from their side to the character screen", async () => {
    // Arrange
    mockApi({ "GET /me/character": json(null, 204), "GET /advisors/bill/dashboard": json({}) });

    // Act
    await renderApp({ session: { ...ADVISOR, hasCharacter: false }, url: "/advisor" });

    // Assert
    expect(await screen.findByRole("header", { name: "Make your character" })).toBeOnTheScreen();
  });

  test("choosing a person and colours changes the preview and marks the choice", async () => {
    // Arrange
    mockApi({ "GET /me/character": json(null, 204) });
    await renderApp({ session: NEW_STUDENT, url: "/character" });
    await screen.findByRole("header", { name: "Make your character" });

    // Act
    await fireEvent.press(screen.getByTestId("person-23"));
    await fireEvent.press(within(screen.getByTestId("skin-swatches")).getByRole("radio", { name: "Cocoa" }));
    await fireEvent.press(within(screen.getByTestId("clothes-swatches")).getByRole("radio", { name: "Mint" }));

    // Assert
    expect(preview().props.nativeID).toBe("23");
    expect(tint("skin")).toBe("#b4805f");
    expect(tint("clothes")).toBe("#bfe8cf");
    expect(screen.getByTestId("person-23")).toBeSelected();
    expect(screen.getByTestId("person-105")).not.toBeSelected();
    expect(within(screen.getByTestId("skin-swatches")).getByRole("radio", { name: "Cocoa" })).toBeSelected();
    /* the grid wears the same colours */
    expect(StyleSheet.flatten(screen.getByTestId("person-2-figure-skin").props.style).tintColor).toBe("#b4805f");
  });

  test("None leaves a part white", async () => {
    // Arrange
    mockApi({ "GET /me/character": json(null, 204) });
    await renderApp({ session: NEW_STUDENT, url: "/character" });
    await screen.findByRole("header", { name: "Make your character" });

    // Act
    await fireEvent.press(within(screen.getByTestId("skin-swatches")).getByRole("radio", { name: "None" }));

    // Assert
    expect(screen.queryByTestId("character-preview-skin")).toBeNull();
    expect(within(screen.getByTestId("skin-swatches")).getByRole("radio", { name: "None" })).toBeSelected();
  });

  test("Shuffle picks another person and colours", async () => {
    // Arrange
    mockApi({ "GET /me/character": json(null, 204) });
    await renderApp({ session: NEW_STUDENT, url: "/character" });
    await screen.findByRole("header", { name: "Make your character" });

    // Act
    await fireEvent.press(screen.getByRole("button", { name: "Shuffle" }));

    // Assert
    expect(preview().props.nativeID).toBe("42");
    expect(tint("skin")).toBe("#926349");
    expect(tint("clothes")).toBe("#bfe8cf");
  });

  test("This is me saves the character, marks the session and moves on to onboarding", async () => {
    // Arrange
    const fetch = mockApi({
      "GET /me/character": json(null, 204),
      "PUT /me/character": (init) => json(JSON.parse(init.body)),
      "GET /students/morgan": json(MORGAN),
    });
    await renderApp({ session: NEW_STUDENT });
    await screen.findByRole("header", { name: "Make your character" });
    await fireEvent.press(within(screen.getByTestId("clothes-swatches")).getByRole("radio", { name: "Sky" }));

    // Act
    await fireEvent.press(screen.getByRole("button", { name: "This is me" }));

    // Assert
    expect(await screen.findByRole("header", { name: "Load your student profile" })).toBeOnTheScreen();
    expect(bodiesSent(fetch, "PUT", "/me/character")).toEqual([{ peepId: 105, skin: "#ebc5e6", clothes: "#bfddf3" }]);
    expect((await savedSession()).hasCharacter).toBe(true);
  });

  test("a save the server refuses shows a plain error and stays", async () => {
    // Arrange
    mockApi({ "GET /me/character": json(null, 204), "PUT /me/character": json({ message: "No." }, 500) });
    await renderApp({ session: NEW_STUDENT, url: "/character" });
    await screen.findByRole("header", { name: "Make your character" });

    // Act
    await fireEvent.press(screen.getByRole("button", { name: "This is me" }));

    // Assert
    expect(await screen.findByText(CHARACTER_SAVE_ERROR)).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "Make your character" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "This is me" })).toBeEnabled();
    expect((await savedSession()).hasCharacter).toBe(false);
  });

  test("an email sign-up with no character yet goes to the character screen", async () => {
    // Arrange
    mockApi({
      "POST /auth/signup": json({ ...NEW_STUDENT, token: "new-token", displayName: "Sam Rivers" }),
      "GET /me/character": json(null, 204),
    });
    await renderApp({ url: "/create-account" });
    await screen.findByRole("header", { name: "Create your account" });
    await fireEvent.changeText(screen.getByPlaceholderText("Your full name"), "Sam Rivers");
    await fireEvent.changeText(screen.getByPlaceholderText("you@tulane.edu"), "sam@tulane.edu");
    await fireEvent.press(screen.getByRole("button", { name: "Continue" }));
    await fireEvent.changeText(await screen.findByPlaceholderText("Password"), "pw-test-1234");
    await fireEvent.changeText(screen.getByPlaceholderText("Confirm password"), "pw-test-1234");

    // Act
    await fireEvent.press(screen.getByRole("button", { name: "Create account" }));

    // Assert
    expect(await screen.findByRole("header", { name: "Make your character" })).toBeOnTheScreen();
  });
});

describe("showing and changing the character", () => {
  test("the account sheet shows the character, and changing it from there opens on it and goes back once saved", async () => {
    // Arrange
    const fetch = mockApi({
      "GET /me/character": json(SAVED),
      "PUT /me/character": (init) => json(JSON.parse(init.body)),
      "GET /account": json(ACCOUNT),
      "GET /students/morgan": json(PORTAL),
    });
    await renderApp({ session: STUDENT, url: "/account" });
    expect((await screen.findByTestId("account-tile-figure")).props.nativeID).toBe("23");
    await fireEvent.press(screen.getByRole("button", { name: "Change character" }));
    await screen.findByRole("header", { name: "Change your character" });
    expect(preview().props.nativeID).toBe("23");
    expect(tint("skin")).toBe("#cf9a7a");

    // Act
    await fireEvent.press(screen.getByTestId("person-48"));
    await fireEvent.press(screen.getByRole("button", { name: "This is me" }));

    // Assert
    expect(await screen.findByText("morgan@tulane.edu")).toBeOnTheScreen();
    expect(screen.queryByRole("header", { name: "Change your character" })).toBeNull();
    expect(bodiesSent(fetch, "PUT", "/me/character")).toEqual([{ peepId: 48, skin: "#cf9a7a", clothes: "#c9cff5" }]);
    expect(screen.getByTestId("account-tile-figure").props.nativeID).toBe("48");
  });

  test("My Path greets by part of day and first name, and the character is the header's", async () => {
    // Arrange
    jest.useFakeTimers({ now: new Date(2026, 11, 7, 19, 5) });
    mockApi({ "GET /me/character": json(SAVED), "GET /students/morgan": json(PORTAL) });

    // Act
    await renderApp({ session: STUDENT, url: "/student" });

    // Assert
    expect(await screen.findByRole("header", { name: /^EVENING,\s+MORGAN\.$/ })).toBeOnTheScreen();
    expect((await screen.findByTestId("header-character-figure", { includeHiddenElements: true })).props.nativeID).toBe("23");
    expect(screen.queryByTestId("portal-character", { includeHiddenElements: true })).toBeNull();
  });

  test("with no character the account sheet shows the initials instead", async () => {
    // Arrange
    mockApi({ "GET /me/character": json(null, 204), "GET /students/morgan": json(PORTAL), "GET /account": json(ACCOUNT) });

    // Act
    await renderApp({ session: STUDENT, url: "/account" });

    // Assert
    expect(await screen.findByText("morgan@tulane.edu")).toBeOnTheScreen();
    expect(screen.getByText("ML")).toBeOnTheScreen();
    expect(screen.queryByTestId("account-tile-figure")).toBeNull();
  });
});
