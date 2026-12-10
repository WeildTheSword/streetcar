import { fireEvent, render, screen, waitFor, within } from "@testing-library/react-native";
import { STUDENT, backToRealTimers, bodiesSent, json, mockApi, renderApp } from "../testing/renderApp";
import { SessionProvider } from "../lib/session";
import { ChangeGoalSheet } from "../components/student/ChangeGoalSheet";
import { PLANNING_TERM } from "../lib/terms";

/* the student's portal, as GET /students/{id} gives it */
const PORTAL = {
  id: "morgan",
  targetRole: "Investment Banker",
  matchPercent: 87,
  matchBasis: "Matched on coursework and GPA.",
  adjacentPaths: [
    { title: "Private Equity Analyst", fitPercent: 79 },
    { title: "Corporate Strategy", fitPercent: 64 },
  ],
  weeklyActions: [],
  firms: [
    { name: "Stifel", mark: "SF", subtitle: "IB Analyst · Freeman pipeline school", favorite: true },
    { name: "Goldman Sachs", mark: "GS", subtitle: "IB Summer Analyst · NYC · 5 Freeman alumni", favorite: true },
  ],
  courses: [],
};
// 9:14 on December 7, local time: a morning
const MORNING = new Date(2026, 11, 7, 9, 14, 52);
const at = (hour, minute) => new Date(2026, 11, 7, hour, minute).toISOString();
const MEETING = { id: 9, withId: 1, withName: "Bill Hudlow", withCharacter: null, startsAt: at(11, 30), tags: [] };

/** Every testID in the rendered tree, in reading order. */
function testIDs(node = screen.toJSON(), found = []) {
  if (Array.isArray(node)) node.forEach((child) => testIDs(child, found));
  else if (node && typeof node === "object") {
    if (node.props?.testID) found.push(node.props.testID);
    (node.children ?? []).forEach((child) => testIDs(child, found));
  }
  return found;
}

afterEach(async () => {
  await backToRealTimers();
});

describe("the top of My Path", () => {
  test("leads with the meeting pill, then the hero, the roles deck and the skyline, with no Welcome back", async () => {
    // Arrange
    jest.useFakeTimers({ now: MORNING });
    mockApi({ "GET /students/morgan": json(PORTAL), "GET /me/appointments": json([MEETING]) });

    // Act
    await renderApp({ session: STUDENT, url: "/student" });
    await screen.findByTestId("meeting-pill");

    // Assert
    const seen = testIDs();
    const order = ["meeting-pill", "tour-target-hero", "path-card-top", "skyline"].map((id) => seen.indexOf(id));
    expect(order.every((place) => place >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    expect(screen.queryByText(/Welcome back/)).toBeNull();
    expect(screen.queryByTestId("portal-header")).toBeNull();
  });

  test("the hero greets by the part of the day and first name, with the fit for the goal's role", async () => {
    // Arrange
    jest.useFakeTimers({ now: MORNING });
    mockApi({ "GET /students/morgan": json(PORTAL), "GET /me/goal": json(null, 204) });

    // Act
    await renderApp({ session: STUDENT, url: "/student" });
    const hero = await screen.findByTestId("tour-target-hero");

    // Assert
    expect(within(hero).getByRole("header", { name: /^MORNING,\s+MORGAN\.$/ })).toBeOnTheScreen();
    expect(within(hero).getByTestId("fit-line")).toHaveTextContent("YOU ARE AN 87% FIT FOR INVESTMENT BANKER.");
    const goal = within(hero).getByTestId("goal-line");
    expect(within(goal).getByText("Goal")).toBeOnTheScreen();
    expect(within(goal).getByText("Investment Banker at Goldman Sachs")).toBeOnTheScreen();
    expect(within(goal).getByRole("button", { name: "Change your goal" })).toBeOnTheScreen();
  });

  test("a fit that is not said with a vowel sound reads A, from the chosen role's own card", async () => {
    // Arrange
    jest.useFakeTimers({ now: new Date(2026, 11, 7, 15, 0) });
    mockApi({
      "GET /students/morgan": json(PORTAL),
      "GET /me/goal": json({ targetRole: "Corporate Strategy", targetCompany: "Stifel" }),
    });

    // Act
    await renderApp({ session: STUDENT, url: "/student" });

    // Assert
    expect(await screen.findByText("Corporate Strategy at Stifel")).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: /^AFTERNOON,\s+MORGAN\.$/ })).toBeOnTheScreen();
    expect(screen.getByTestId("fit-line")).toHaveTextContent("YOU ARE A 64% FIT FOR CORPORATE STRATEGY.");
    expect(screen.getByRole("button", { name: "Why 64%" })).toBeOnTheScreen();
  });

  test("Plan takes the full width, and Find alumni and Why share the row under it", async () => {
    // Arrange
    mockApi({ "GET /students/morgan": json(PORTAL) });

    // Act
    await renderApp({ session: STUDENT, url: "/student" });
    const plan = await screen.findByRole("button", { name: `Plan ${PLANNING_TERM.name}` });

    // Assert
    const row = screen.getByTestId("hero-actions");
    expect(within(row).queryByRole("button", { name: `Plan ${PLANNING_TERM.name}` })).toBeNull();
    expect(within(row).getByRole("button", { name: "Find alumni" })).toBeOnTheScreen();
    expect(within(row).getByRole("button", { name: "Why 87%" })).toBeOnTheScreen();
    for (const button of [plan, within(row).getByRole("button", { name: "Find alumni" }), within(row).getByRole("button", { name: "Why 87%" })]) {
      expect(button).toHaveStyle({ minHeight: 44 });
    }
  });

  test(`Plan ${PLANNING_TERM.name} opens that term's catalogue on Courses`, async () => {
    // Arrange
    mockApi({
      "GET /students/morgan": json(PORTAL),
      "GET /me/completed-courses": json([]),
      "GET /me/schedule": json([]),
      "GET /courses": json([]),
      "GET /submissions": json([]),
      [`GET /catalog?q=&limit=50&term=${PLANNING_TERM.code}`]: json([]),
    });
    await renderApp({ session: STUDENT, url: "/student" });

    // Act
    await fireEvent.press(await screen.findByRole("button", { name: `Plan ${PLANNING_TERM.name}` }));

    // Assert
    await waitFor(() => expect(screen).toHavePathname("/student/courses"));
    expect(screen).toHaveSearchParams({ term: PLANNING_TERM.code, tab: "catalogue" });
  });

  test("Find alumni opens Messages on the alumni", async () => {
    // Arrange
    mockApi({ "GET /students/morgan": json(PORTAL), "GET /chat/conversations": json([]), "GET /me/alumni": json([]) });
    await renderApp({ session: STUDENT, url: "/student" });

    // Act
    await fireEvent.press(await screen.findByRole("button", { name: "Find alumni" }));

    // Assert
    await waitFor(() => expect(screen).toHavePathname("/student/messages"));
    expect(screen).toHaveSearchParams({ filter: "alumni" });
  });

  test("Why opens Your record in the account sheet", async () => {
    // Arrange
    mockApi({ "GET /students/morgan": json(PORTAL), "GET /me/onboarding": json(null, 204), "GET /me/completed-courses": json([]) });
    await renderApp({ session: STUDENT, url: "/student" });

    // Act
    await fireEvent.press(await screen.findByRole("button", { name: "Why 87%" }));

    // Assert
    expect(await screen.findByRole("header", { name: "YOUR RECORD." })).toBeOnTheScreen();
    expect(screen).toHavePathname("/account");
    expect(screen).toHaveSearchParams({ view: "record" });
  });
});

describe("the roles deck under the hero", () => {
  const top = () => within(screen.getByTestId("path-card-top")).getByRole("header").props.children;

  test("is headed Roles by current fit, and next and back turn the cards", async () => {
    // Arrange
    mockApi({ "GET /students/morgan": json(PORTAL) });
    await renderApp({ session: STUDENT, url: "/student" });
    await screen.findByTestId("path-card-top");
    const seen = [top()];

    // Act
    await fireEvent.press(screen.getByRole("button", { name: "Next role" }));
    seen.push(top());
    await fireEvent.press(screen.getByRole("button", { name: "Previous role" }));
    seen.push(top());
    await fireEvent.press(screen.getByRole("button", { name: "Previous role" }));
    seen.push(top());

    // Assert
    expect(screen.getByText("Roles by current fit")).toBeOnTheScreen();
    expect(seen).toEqual(["Investment Banker", "Private Equity Analyst", "Investment Banker", "Corporate Strategy"]);
    expect(screen.getByRole("button", { name: "Next role" })).toHaveStyle({ minWidth: 44, minHeight: 44 });
  });

  test("the skyline sits under the deck, hidden from screen readers", async () => {
    // Arrange
    mockApi({ "GET /students/morgan": json(PORTAL) });

    // Act
    await renderApp({ session: STUDENT, url: "/student" });
    await screen.findByTestId("path-card-top");

    // Assert
    const skyline = screen.getByTestId("skyline", { includeHiddenElements: true });
    expect(skyline).not.toBeVisible();
    expect(skyline).toHaveProp("accessibilityElementsHidden", true);
  });
});

describe("changing the goal from the hero", () => {
  test("Change opens the roles by fit, and picking one saves it and closes the sheet", async () => {
    // Arrange
    const fetchMock = mockApi({
      "GET /students/morgan": json(PORTAL),
      "GET /me/goal": json(null, 204),
      "PUT /me/goal": (init) => json(JSON.parse(init.body)),
    });
    await renderApp({ session: STUDENT, url: "/student" });
    await fireEvent.press(await screen.findByRole("button", { name: "Change your goal" }));
    const sheet = screen.getByTestId("change-goal");
    expect(screen.getByRole("header", { name: "Choose your target role" })).toBeOnTheScreen();
    expect(within(sheet).getByRole("button", { name: "Investment Banker, 87% fit" })).toHaveProp("accessibilityState", { selected: true });

    // Act
    await fireEvent.press(within(sheet).getByRole("button", { name: "Private Equity Analyst, 79% fit" }));

    // Assert
    expect(bodiesSent(fetchMock, "PUT", "/me/goal").at(-1)).toEqual({ targetRole: "Private Equity Analyst", targetCompany: "Goldman Sachs" });
    expect(await screen.findByText("Private Equity Analyst at Goldman Sachs")).toBeOnTheScreen();
    expect(screen.getByTestId("fit-line")).toHaveTextContent("YOU ARE A 79% FIT FOR PRIVATE EQUITY ANALYST.");
    expect(screen.queryByTestId("change-goal")).toBeNull();
  });

  test("a tap on the backdrop closes the sheet without saving", async () => {
    // Arrange
    const fetchMock = mockApi({ "GET /students/morgan": json(PORTAL), "GET /me/goal": json(null, 204) });
    await renderApp({ session: STUDENT, url: "/student" });
    await fireEvent.press(await screen.findByRole("button", { name: "Change your goal" }));

    // Act
    await fireEvent.press(screen.getByTestId("sheet-backdrop", { includeHiddenElements: true }));

    // Assert
    expect(screen.queryByTestId("change-goal")).toBeNull();
    expect(bodiesSent(fetchMock, "PUT", "/me/goal")).toEqual([]);
  });

  test("with pick company it lists the firms, the likeliest first", async () => {
    // Arrange
    mockApi({});

    // Act
    await render(
      <SessionProvider>
        <ChangeGoalSheet visible pick="company" portal={PORTAL} onClose={() => {}} />
      </SessionProvider>,
    );

    // Assert
    const sheet = screen.getByTestId("change-goal");
    expect(screen.getByRole("header", { name: "Choose your target company" })).toBeOnTheScreen();
    expect(within(sheet).getAllByRole("button", { name: /^(Goldman Sachs|Stifel)$/ }).map((b) => b.props.accessibilityLabel)).toEqual(["Goldman Sachs", "Stifel"]);
  });
});
