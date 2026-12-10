import { StyleSheet } from "react-native";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react-native";
import { SessionProvider, useSession } from "../lib/session";
import { ADVISOR, STUDENT, backToRealTimers, json, mockApi, renderApp, savedSession } from "../testing/renderApp";

const SAVED = { peepId: 23, skin: "#cf9a7a", clothes: "#c9cff5" };
const ACCOUNT = {
  name: "Morgan Lee",
  role: "STUDENT",
  email: "morgan@tulane.edu",
  classYear: "2027",
  submissionCount: 2,
  appointments: [],
  conversations: [],
};
const ADVISOR_ACCOUNT = { ...ACCOUNT, name: "Bill Hudlow", role: "ADVISOR", email: "bill@tulane.edu", classYear: null, submissionCount: 0 };
const PORTAL = {
  id: "morgan",
  name: "Morgan Lee",
  major: "Finance + CS",
  year: "Junior",
  gpa: 3.7,
  targetRole: "Investment Banker",
  matchPercent: 87,
  matchBasis: "Your coursework and GPA put you where last year's hires were.",
  adjacentPaths: [],
  weeklyActions: [],
  firms: [],
  courses: [],
};
const ANSWERS = { major: "Finance + Computer Science", expectedGraduation: "May 2027", careerGoal: "Investment Banking", focus: null };
const COURSES = [
  { term: "2025 Fall", code: "FINE 3010", title: "Corporate Finance", credits: 3, grade: "A" },
  { term: "2025 Fall", code: "ACCN 2010", title: "Accounting", credits: 3, grade: "A" },
];

const STUDENT_ROUTES = {
  "GET /me/character": json(SAVED),
  "GET /account": json(ACCOUNT),
  "GET /students/morgan": json(PORTAL),
};
const CONSOLE = {
  advisor: { studentCount: 3, appointmentCount: 4 },
  nextAppointment: { time: "2:00 PM" },
  nextStudent: { name: "Morgan Thibodaux", targetRole: "Analyst", concerns: [], firms: [], conversations: [], strategies: [] },
  schedule: [],
  updates: [],
  alumniRadar: [],
};
const ADVISOR_ROUTES = {
  "GET /me/character": json(SAVED),
  "GET /account": json(ADVISOR_ACCOUNT),
  "GET /advisors/bill/dashboard": json(CONSOLE),
};
const RECORD_ROUTES = {
  ...STUDENT_ROUTES,
  "GET /me/onboarding": json(ANSWERS),
  "GET /me/completed-courses": json(COURSES),
};

afterEach(async () => {
  await backToRealTimers();
});

const rowNames = () => screen.getAllByTestId(/^account-row-/).map((row) => row.props.accessibilityLabel);

describe("the account sheet's first page", () => {
  test("a student sees the big character, the name, the line about them and the four rows", async () => {
    // Arrange
    mockApi(STUDENT_ROUTES);

    // Act
    await renderApp({ session: STUDENT, url: "/account" });

    // Assert
    expect(await screen.findByText("morgan@tulane.edu")).toBeOnTheScreen();
    expect(screen.getByText("YOUR ACCOUNT")).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "Morgan Lee." })).toBeOnTheScreen();
    expect(screen.getByTestId("account-line")).toHaveTextContent("Finance + CS, Junior · morgan@tulane.edu");
    const tile = StyleSheet.flatten(screen.getByTestId("account-tile").props.style);
    expect(tile.height).toBeGreaterThanOrEqual(tile.width * 1.12);
    expect((await screen.findByTestId("account-tile-figure")).props.nativeID).toBe("23");
    expect(screen.getByRole("button", { name: "Change character" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Show the tour again" })).toBeOnTheScreen();
    expect(rowNames()).toEqual([
      "Profile, Name, email, class year, goal",
      "Your record, Your ticket, major, GPA, match, onboarding answers",
      "Academic profile, Your submitted profiles: add, edit",
      "Settings, This phone: server, sign-in, tour",
    ]);
    expect(screen.getByRole("button", { name: "Sign out" })).toBeOnTheScreen();
  });

  test("an advisor has Profile, Your sessions and Settings, and no record or academic profile", async () => {
    // Arrange
    mockApi(ADVISOR_ROUTES);

    // Act
    await renderApp({ session: ADVISOR, url: "/account" });

    // Assert
    expect(await screen.findByText("bill@tulane.edu")).toBeOnTheScreen();
    expect(rowNames()).toEqual([
      "Profile, Name, email, role",
      "Your sessions, Every session you have booked",
      "Settings, This phone: server, sign-in, tour",
    ]);
    expect(screen.getByRole("button", { name: "Change character" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Show the tour again" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Sign out" })).toBeOnTheScreen();
  });

  test("Your sessions closes the sheet and opens the advisor's sessions", async () => {
    // Arrange
    mockApi(ADVISOR_ROUTES);
    await renderApp({ session: ADVISOR, url: "/advisor" });
    await fireEvent.press(await screen.findByRole("button", { name: "Your account" }));

    // Act
    await fireEvent.press(await screen.findByTestId("account-row-sessions"));

    // Assert
    await waitFor(() => expect(screen).toHavePathname("/advisor"));
    expect(screen).toHaveSearchParams({ view: "sessions" });
  });

  test.each([["record"], ["academic"]])("an advisor asking for %s gets the first page", async (view) => {
    // Arrange
    mockApi(ADVISOR_ROUTES);

    // Act
    await renderApp({ session: ADVISOR, url: `/account?view=${view}` });

    // Assert
    expect(await screen.findByText("YOUR ACCOUNT")).toBeOnTheScreen();
    expect(screen.queryByText("YOUR RECORD.")).toBeNull();
    expect(screen.queryByText("ACADEMIC PROFILE.")).toBeNull();
  });

  test("an unknown view is the first page", async () => {
    // Arrange
    mockApi(STUDENT_ROUTES);

    // Act
    await renderApp({ session: STUDENT, url: "/account?view=nowhere" });

    // Assert
    expect(await screen.findByText("YOUR ACCOUNT")).toBeOnTheScreen();
  });

  test("Change character opens the character maker on the saved one", async () => {
    // Arrange
    mockApi(STUDENT_ROUTES);
    await renderApp({ session: STUDENT, url: "/account" });

    // Act
    await fireEvent.press(await screen.findByRole("button", { name: "Change character" }));

    // Assert
    expect(await screen.findByRole("header", { name: "Change your character" })).toBeOnTheScreen();
    expect(screen).toHaveSearchParams({ edit: "1" });
  });

  test("each row opens its view, and the back pill returns to the first page", async () => {
    // Arrange
    mockApi({ ...RECORD_ROUTES, "GET /me/goal": json(null, 204), "GET /submissions": json([]) });
    await renderApp({ session: STUDENT, url: "/account" });
    const titles = [];

    // Act
    for (const [key, title] of [
      ["profile", "PROFILE."],
      ["record", "YOUR RECORD."],
      ["academic", "ACADEMIC PROFILE."],
      ["settings", "SETTINGS."],
    ]) {
      await fireEvent.press(await screen.findByTestId(`account-row-${key}`));
      titles.push((await screen.findByRole("header", { name: title })).props.children);
      expect(screen).toHaveSearchParams({ view: key });
      await fireEvent.press(screen.getByRole("button", { name: "Your account" }));
      await screen.findByText("YOUR ACCOUNT");
    }

    // Assert
    expect(titles).toEqual(["PROFILE.", "YOUR RECORD.", "ACADEMIC PROFILE.", "SETTINGS."]);
    expect(screen).toHaveSearchParams({ view: "account" });
  });
});

describe("a view's header", () => {
  test("has the back pill, the small character, the name as an eyebrow and the title", async () => {
    // Arrange
    mockApi(STUDENT_ROUTES);

    // Act
    await renderApp({ session: STUDENT, url: "/account?view=settings" });

    // Assert
    expect(await screen.findByRole("header", { name: "SETTINGS." })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Your account" })).toBeOnTheScreen();
    expect(screen.getByTestId("account-header-name")).toHaveTextContent("Morgan Lee");
    expect(StyleSheet.flatten(screen.getByTestId("account-header-portrait").props.style).width).toBe(28);
    expect(screen.getByRole("button", { name: "Close" })).toBeOnTheScreen();
  });
});

describe("Profile", () => {
  test("a student sees name, email, role, class year, goal, profiles submitted and how they signed in", async () => {
    // Arrange
    mockApi({ ...STUDENT_ROUTES, "GET /me/goal": json({ targetRole: "Investment Banker", targetCompany: "Goldman Sachs" }) });

    // Act
    await renderApp({ session: { ...STUDENT, signInMethod: "password" }, url: "/account?view=profile" });

    // Assert
    expect(await screen.findByText("ABOUT YOU")).toBeOnTheScreen();
    const facts = await screen.findAllByTestId(/^fact-/);
    expect(facts.map((fact) => fact.props.accessibilityLabel)).toEqual([
      "Name: Morgan Lee",
      "Email: morgan@tulane.edu",
      "Role: Student",
      "Class year: 2027",
      "Goal: Investment Banker at Goldman Sachs",
      "Profiles submitted: 2",
      "Signed in with: Email and password",
    ]);
    expect(screen.queryByRole("button", { name: "Edit" })).toBeNull();
  });

  test("with no goal it says so, and a session restored without its sign-in method has no Signed in with", async () => {
    // Arrange
    mockApi({ ...STUDENT_ROUTES, "GET /me/goal": json(null, 204) });

    // Act
    await renderApp({ session: STUDENT, url: "/account?view=profile" });

    // Assert
    expect(await screen.findByText("No goal on file yet.")).toBeOnTheScreen();
    expect(screen.queryByText("Signed in with")).toBeNull();
  });

  test("an advisor sees name, email and role only", async () => {
    // Arrange
    mockApi(ADVISOR_ROUTES);

    // Act
    await renderApp({ session: { ...ADVISOR, signInMethod: "google" }, url: "/account?view=profile" });

    // Assert
    await screen.findByText("bill@tulane.edu");
    const facts = screen.getAllByTestId(/^fact-/);
    expect(facts.map((fact) => fact.props.accessibilityLabel)).toEqual([
      "Name: Bill Hudlow",
      "Email: bill@tulane.edu",
      "Role: Advisor",
      "Signed in with: Google",
    ]);
  });

  test("a failed read says so with Try again, and the rest of the sheet still works", async () => {
    // Arrange
    let calls = 0;
    mockApi({
      ...STUDENT_ROUTES,
      "GET /account": () => (calls++ === 0 ? json({ message: "Down" }, 500) : json(ACCOUNT)),
      "GET /me/goal": json(null, 204),
    });
    await renderApp({ session: STUDENT, url: "/account?view=profile" });
    expect(await screen.findByText("Unable to load your account. Please try again.")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Your account" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Sign out" })).toBeOnTheScreen();

    // Act
    await fireEvent.press(screen.getByRole("button", { name: "Try again" }));

    // Assert
    expect(await screen.findByText("morgan@tulane.edu")).toBeOnTheScreen();
  });
});

describe("Your record", () => {
  test("shows the ticket with the transcript and the path, the strongest path and why, and the answers", async () => {
    // Arrange
    mockApi(RECORD_ROUTES);

    // Act
    await renderApp({ session: STUDENT, url: "/account?view=record" });

    // Assert
    expect(await screen.findByText("YOUR TICKET")).toBeOnTheScreen();
    const ticket = await screen.findByTestId("ticket-front");
    expect(within(ticket).getByTestId("ticket-name")).toHaveTextContent("Morgan Lee");
    expect(within(ticket).getByTestId("ticket-row-Transcript")).toHaveTextContent("Transcript6 credits · GPA 4.00");
    expect(within(ticket).getByTestId("ticket-row-Path")).toHaveTextContent("PathInvestment Banker · 87%");
    expect(screen.getByText("Strongest path: Investment Banker, 87%")).toBeOnTheScreen();
    expect(screen.getByText("Your coursework and GPA put you where last year's hires were.")).toBeOnTheScreen();
    expect(screen.getByText("Runs onboarding again: profile, transcript, scan.")).toBeOnTheScreen();
    expect(screen.getByText("YOUR ONBOARDING ANSWERS")).toBeOnTheScreen();
    const answers = screen.getAllByTestId(/^answer-/).map((row) => row.props.accessibilityLabel);
    expect(answers).toEqual([
      "Major / program: Finance + Computer Science",
      "Expected graduation: May 2027",
      "Where you want to end up: Investment Banking",
    ]);
    expect(screen.queryByText(/No\. \d/)).toBeNull();
  });

  test.each([["Reprint your ticket"], ["Edit your onboarding answers"]])("%s opens the onboarding", async (name) => {
    // Arrange
    mockApi(RECORD_ROUTES);
    await renderApp({ session: STUDENT, url: "/account?view=record" });

    // Act
    await fireEvent.press(await screen.findByRole("button", { name }));

    // Assert
    await waitFor(() => expect(screen).toHavePathname("/onboarding"));
  });

  test("a failed read says so with Try again", async () => {
    // Arrange
    mockApi({ ...RECORD_ROUTES, "GET /students/morgan": json({ message: "Down" }, 500) });

    // Act
    await renderApp({ session: STUDENT, url: "/account?view=record" });

    // Assert
    expect(await screen.findByText("Unable to load your account. Please try again.")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Try again" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Sign out" })).toBeOnTheScreen();
  });
});

describe("Academic profile", () => {
  test("lists the profiles inside the sheet, and New profile opens the form over it", async () => {
    // Arrange
    mockApi({
      ...STUDENT_ROUTES,
      "GET /submissions": json([{ id: 7, gpa: 3.5, completedCourses: "CMPS 1500", major: "Finance", careerGoal: "Banker" }]),
    });
    await renderApp({ session: STUDENT, url: "/account?view=academic" });
    expect(await screen.findByText("Finance: Banker")).toBeOnTheScreen();
    expect(screen.queryByText("My profiles")).toBeNull();

    // Act
    await fireEvent.press(screen.getByRole("button", { name: "New profile" }));

    // Assert
    expect(await screen.findByRole("button", { name: "Save profile" })).toBeOnTheScreen();
    expect(screen).toHavePathname("/profile/new");
  });
});

describe("Settings", () => {
  test("shows this phone's server, how they signed in and their role, and the tour", async () => {
    // Arrange
    mockApi(STUDENT_ROUTES);

    // Act
    await renderApp({ session: { ...STUDENT, signInMethod: "apple" }, url: "/account?view=settings" });

    // Assert
    expect(await screen.findByText("THIS PHONE")).toBeOnTheScreen();
    const facts = screen.getAllByTestId(/^fact-/).map((fact) => fact.props.accessibilityLabel);
    expect(facts).toEqual(["Connected to: api.test", "Signed in with: Apple", "Role: Student"]);
    expect(screen.getByText("GUIDE")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Show the tour again" })).toBeOnTheScreen();
    expect(screen.queryByText(/Transcript access/)).toBeNull();
  });
});

describe("leaving the sheet", () => {
  test("Sign out asks first, and Cancel keeps them signed in", async () => {
    // Arrange
    mockApi(STUDENT_ROUTES);
    await renderApp({ session: STUDENT, url: "/account" });
    await fireEvent.press(await screen.findByRole("button", { name: "Sign out" }));
    expect(await screen.findByRole("header", { name: "Sign out of Streetcar?" })).toBeOnTheScreen();

    // Act
    await fireEvent.press(screen.getByRole("button", { name: "Cancel" }));

    // Assert
    expect(screen.queryByRole("header", { name: "Sign out of Streetcar?" })).toBeNull();
    expect(await savedSession()).not.toBeNull();
  });

  test("confirming Sign out signs them out and lands on the start", async () => {
    // Arrange
    mockApi(STUDENT_ROUTES);
    await renderApp({ session: STUDENT, url: "/account?view=settings" });
    await fireEvent.press(await screen.findByRole("button", { name: "Sign out" }));
    await screen.findByRole("header", { name: "Sign out of Streetcar?" });

    // Act
    /* the dialog's answer comes after the sheet's own Sign out */
    await fireEvent.press(screen.getAllByRole("button", { name: "Sign out" }).at(-1));

    // Assert
    expect(await screen.findByRole("button", { name: "I already have an account" })).toBeOnTheScreen();
    expect(screen).toHavePathname("/start");
    expect(await savedSession()).toBeNull();
  });

  test("the close X goes back to the tab as it was", async () => {
    // Arrange
    mockApi(STUDENT_ROUTES);
    await renderApp({ session: STUDENT, url: "/student" });
    await fireEvent.press(await screen.findByRole("button", { name: "Your account" }));
    await screen.findByText("YOUR ACCOUNT");

    // Act
    await fireEvent.press(screen.getByRole("button", { name: "Close" }));

    // Assert
    await waitFor(() => expect(screen).toHavePathname("/student"));
    expect(screen.queryByText("YOUR ACCOUNT")).toBeNull();
  });
});

describe("how the session was signed in", () => {
  /** Renders the session provider alone and hands back its live context value. */
  async function renderSession() {
    const current = {};
    function Probe() {
      Object.assign(current, useSession());
      return null;
    }
    await render(
      <SessionProvider>
        <Probe />
      </SessionProvider>,
    );
    await waitFor(() => expect(current.restoring).toBe(false));
    return current;
  }

  test("an email and password sign-in is kept as password", async () => {
    // Arrange
    const { token: _token, ...me } = STUDENT;
    mockApi({ "POST /auth/login": json({ ...me, token: "fresh" }) });
    const session = await renderSession();

    // Act
    await act(async () => {
      await session.signIn("morgan@tulane.edu", "streetcar");
    });

    // Assert
    expect((await savedSession()).signInMethod).toBe("password");
    expect(session.session.signInMethod).toBe("password");
  });
});
