import { StyleSheet } from "react-native";
import { fireEvent, screen, waitFor } from "@testing-library/react-native";
import { randomCharacter } from "../components/character/palette";
import { markCharacterTipDue } from "../lib/characterTip";
import { ADVISOR, ALUMNI, STUDENT, backToRealTimers, json, mockApi, renderApp } from "../testing/renderApp";
import { colors } from "../theme";

/* the character screen's random start is chosen here, so a first save knows what it sends */
jest.mock("../components/character/palette", () => ({
  ...jest.requireActual("../components/character/palette"),
  randomCharacter: jest.fn(),
}));

const TIP = "This is you now. Students see this face beside your messages and in the huddle.";
const SAVED = { peepId: 23, skin: "#cf9a7a", clothes: "#c9cff5" };
const STUDENT_ACCOUNT = {
  name: "Morgan Lee",
  role: "STUDENT",
  email: "morgan@tulane.edu",
  classYear: 2027,
  submissionCount: 0,
  appointments: [],
  conversations: [],
};
const ADVISOR_ACCOUNT = { ...STUDENT_ACCOUNT, role: "ADVISOR", email: "bill@tulane.edu", classYear: null };
const ALUM_ACCOUNT = {
  name: "Rachel Stone",
  role: "ALUMNI",
  email: "rachel@tulane.edu",
  appointments: [],
  conversations: [],
  alumni: { school: "Tulane", gradYear: 2019, currentRole: "Analyst", city: "New York" },
};
const CONSOLE = {
  advisor: { studentCount: 3, appointmentCount: 4 },
  nextAppointment: { time: "2:00 PM" },
  nextStudent: { name: "Morgan Thibodaux", targetRole: "Analyst", concerns: [], firms: [], conversations: [], strategies: [] },
  schedule: [],
  updates: [],
  alumniRadar: [],
};
const STUDENT_ROUTES = {
  "GET /me/character": json(SAVED),
  "GET /students/morgan": json({ targetRole: "Investment Banking Analyst", matchPercent: 82 }),
  "GET /account": json(STUDENT_ACCOUNT),
};
const ADVISOR_ROUTES = {
  "GET /me/character": json(SAVED),
  "GET /advisors/bill/dashboard": json(CONSOLE),
  "GET /account": json(ADVISOR_ACCOUNT),
};
const ALUM_ROUTES = { "GET /me/character": json(null, 204), "GET /account": json(ALUM_ACCOUNT) };

/* the header character's own picture is hidden from screen readers (the button names it), so look past that */
const headerPortrait = () => screen.findByTestId("header-character", { includeHiddenElements: true });

beforeEach(() => {
  randomCharacter.mockReturnValue(SAVED);
});

afterEach(async () => {
  await backToRealTimers();
});

describe("the character in the header", () => {
  test("a student sees their character at the top right, a 40 pt face with a ring in a 44 pt button", async () => {
    // Arrange
    mockApi(STUDENT_ROUTES);

    // Act
    await renderApp({ session: STUDENT, url: "/student" });
    const button = await screen.findByRole("button", { name: "Your account" });
    const portrait = await headerPortrait();

    // Assert
    expect(StyleSheet.flatten(button.props.style)).toEqual(expect.objectContaining({ minWidth: 44, minHeight: 44 }));
    expect(StyleSheet.flatten(portrait.props.style)).toEqual(
      expect.objectContaining({ width: 44, height: 44, borderWidth: 2, borderColor: colors.burgundy }),
    );
    expect((await screen.findByTestId("header-character-figure", { includeHiddenElements: true })).props.nativeID).toBe("23");
  });

  test("pressing it opens the account over the tab", async () => {
    // Arrange
    mockApi(STUDENT_ROUTES);
    await renderApp({ session: STUDENT, url: "/student" });

    // Act
    await fireEvent.press(await screen.findByRole("button", { name: "Your account" }));

    // Assert
    await waitFor(() => expect(screen).toHavePathname("/account"));
    expect(await screen.findByText("morgan@tulane.edu")).toBeOnTheScreen();
  });

  test("an advisor sees their character in the header too", async () => {
    // Arrange
    mockApi(ADVISOR_ROUTES);

    // Act
    await renderApp({ session: ADVISOR, url: "/advisor" });

    // Assert
    expect(await screen.findByRole("button", { name: "Your account" })).toBeOnTheScreen();
  });

  test("an alum has no character in the header", async () => {
    // Arrange
    mockApi(ALUM_ROUTES);

    // Act
    await renderApp({ session: ALUMNI, url: "/alumni" });
    await screen.findAllByTestId("tab-label");

    // Assert
    expect(screen.queryByRole("button", { name: "Your account" })).toBeNull();
  });
});

describe("the account route", () => {
  test("/account opens today's account for a student", async () => {
    // Arrange
    mockApi(STUDENT_ROUTES);

    // Act
    await renderApp({ session: STUDENT, url: "/account" });

    // Assert
    expect(await screen.findByText("morgan@tulane.edu")).toBeOnTheScreen();
    expect(screen).toHavePathname("/account");
  });

  test("/account opens today's account for an advisor", async () => {
    // Arrange
    mockApi(ADVISOR_ROUTES);

    // Act
    await renderApp({ session: ADVISOR, url: "/account" });

    // Assert
    expect(await screen.findByText("bill@tulane.edu")).toBeOnTheScreen();
    expect(screen).toHavePathname("/account");
  });

  test("/account sends an alum to their Me tab", async () => {
    // Arrange
    mockApi(ALUM_ROUTES);

    // Act
    await renderApp({ session: ALUMNI, url: "/account" });

    // Assert
    await waitFor(() => expect(screen).toHavePathname("/alumni/me"));
  });
});

describe("the advisor's character tip", () => {
  test("shows under the header character while it is due", async () => {
    // Arrange
    mockApi(ADVISOR_ROUTES);
    await markCharacterTipDue(ADVISOR);

    // Act
    await renderApp({ session: ADVISOR, url: "/advisor" });

    // Assert
    expect(await screen.findByText(TIP)).toBeOnTheScreen();
  });

  test("a tap on the tip puts it away for good", async () => {
    // Arrange
    mockApi(ADVISOR_ROUTES);
    await markCharacterTipDue(ADVISOR);
    await renderApp({ session: ADVISOR, url: "/advisor" });

    // Act
    await fireEvent.press(await screen.findByText(TIP));

    // Assert
    await waitFor(() => expect(screen.queryByText(TIP)).toBeNull());
    await backToRealTimers();
    await renderApp({ session: ADVISOR, url: "/advisor" });
    await screen.findByRole("button", { name: "Your account" });
    expect(screen.queryByText(TIP)).toBeNull();
  });

  test("pressing the character puts the tip away and opens the account", async () => {
    // Arrange
    mockApi(ADVISOR_ROUTES);
    await markCharacterTipDue(ADVISOR);
    await renderApp({ session: ADVISOR, url: "/advisor" });
    await screen.findByText(TIP);

    // Act
    await fireEvent.press(screen.getByRole("button", { name: "Your account" }));

    // Assert
    await waitFor(() => expect(screen).toHavePathname("/account"));
    await waitFor(() => expect(screen.queryByText(TIP, { includeHiddenElements: true })).toBeNull());
  });

  test("is not shown when it is not due", async () => {
    // Arrange
    mockApi(ADVISOR_ROUTES);

    // Act
    await renderApp({ session: ADVISOR, url: "/advisor" });
    await screen.findByRole("button", { name: "Your account" });

    // Assert
    expect(screen.queryByText(TIP)).toBeNull();
  });

  test("is never shown to a student", async () => {
    // Arrange
    mockApi(STUDENT_ROUTES);
    await markCharacterTipDue(STUDENT);

    // Act
    await renderApp({ session: STUDENT, url: "/student" });
    await screen.findByRole("button", { name: "Your account" });

    // Assert
    expect(screen.queryByText(TIP)).toBeNull();
  });

  test("an advisor's first character lands them on Today with the tip showing", async () => {
    // Arrange
    mockApi({
      ...ADVISOR_ROUTES,
      "GET /me/character": json(null, 204),
      "PUT /me/character": (init) => json(JSON.parse(init.body)),
    });
    await renderApp({ session: { ...ADVISOR, hasCharacter: false }, url: "/character" });
    await screen.findByRole("header", { name: "Make your character" });

    // Act
    await fireEvent.press(screen.getByRole("button", { name: "This is me" }));

    // Assert
    expect(await screen.findByText(TIP)).toBeOnTheScreen();
    expect(screen).toHavePathname("/advisor");
  });

  test("changing the character from the account does not bring the tip back", async () => {
    // Arrange
    mockApi({ ...ADVISOR_ROUTES, "PUT /me/character": (init) => json(JSON.parse(init.body)) });
    await renderApp({ session: ADVISOR, url: "/advisor" });
    await fireEvent.press(await screen.findByRole("button", { name: "Your account" }));
    await fireEvent.press(await screen.findByRole("button", { name: "Change your character" }));
    await screen.findByRole("header", { name: "Change your character" });

    // Act
    await fireEvent.press(screen.getByRole("button", { name: "This is me" }));

    // Assert
    expect(await screen.findByText("bill@tulane.edu")).toBeOnTheScreen();
    expect(screen.queryByRole("header", { name: "Change your character" })).toBeNull();
    /* the tabs wait under the account, hidden from queries by default, so look there too */
    expect(screen.queryByText(TIP, { includeHiddenElements: true })).toBeNull();
  });
});
