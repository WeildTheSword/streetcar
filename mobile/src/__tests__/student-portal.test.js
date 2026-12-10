import { act, fireEvent, screen, waitFor, within } from "@testing-library/react-native";
import { STUDENT, backToRealTimers, bodiesSent, json, mockApi, renderApp } from "../testing/renderApp";
import * as SecureStore from "expo-secure-store";

const PORTAL = {
  id: "morgan",
  targetRole: "Investment Banking Analyst",
  matchPercent: 82,
  matchBasis: "Matched on coursework and GPA.",
  matchSource: "Freeman outcomes, 2025",
  adjacentPaths: [{ title: "Equity Research", fitPercent: 74 }],
  weeklyActions: [{ title: "Email an alum", detail: "Two sentences is enough.", done: false }],
  firms: [{ name: "Evercore", mark: "EV", subtitle: "New York", favorite: true }],
  courses: [
    {
      code: "FINE 3010",
      title: "Corporate Finance",
      why: "Core to the role.",
      instructor: "Dr. Roux",
      meeting: "MW 10:00",
      fit: "A+",
      credits: 3,
    },
  ],
};

const WAKING = "Loading. The server can take up to three minutes to wake.";
const UNREACHABLE = "The server is not answering yet. It may be waking up, which can take up to three minutes: try again in a moment, or check your connection.";

describe("Student portal", () => {
  test("renders the portal that GET /students/{id} returns for the signed-in student", async () => {
    // Arrange
    const fetch = mockApi({ "GET /students/morgan": json(PORTAL) });

    // Act
    await renderApp({ session: STUDENT, url: "/student" });

    // Assert
    expect(await screen.findByRole("header", { name: "Investment Banking Analyst" })).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: /^(MORNING|AFTERNOON|EVENING),\s+MORGAN\.$/ })).toBeOnTheScreen();
    expect(within(screen.getByTestId("path-card-top")).getByText("82%")).toBeOnTheScreen();
    expect(screen.getByText("Equity Research")).toBeOnTheScreen();
    expect(screen.getByText("Email an alum")).toBeOnTheScreen();
    expect(screen.getAllByText("Evercore").length).toBeGreaterThan(0);
    expect(fetch).toHaveBeenCalledWith(
      "http://api.test/students/morgan",
      expect.objectContaining({ headers: { Authorization: "Bearer student-token" } }),
    );
  });

  test("a slow first load shows the waking message until the data arrives", async () => {
    // Arrange
    let answer;
    const slow = new Promise((resolve) => {
      answer = resolve;
    });
    mockApi({ "GET /students/morgan": () => slow });
    await renderApp({ session: STUDENT, url: "/student" });
    expect(await screen.findByText(WAKING)).toBeOnTheScreen();

    // Act
    await act(async () => answer(json(PORTAL)));

    // Assert
    expect(await screen.findByRole("header", { name: "Investment Banking Analyst" })).toBeOnTheScreen();
    expect(screen.queryByText(WAKING)).not.toBeOnTheScreen();
  });

  test("a failed load shows the error, and Try again loads the portal", async () => {
    // Arrange
    let reachable = false;
    mockApi({
      "GET /students/morgan": () => {
        if (!reachable) throw new TypeError("Network request failed");
        return json(PORTAL);
      },
      "GET /me/appointments": () => {
        if (!reachable) throw new TypeError("Network request failed");
        return json([]);
      },
    });
    await renderApp({ session: STUDENT, url: "/student" });
    expect(await screen.findByText(UNREACHABLE)).toBeOnTheScreen();
    reachable = true;

    // Act
    await fireEvent.press(screen.getByRole("button", { name: "Try again" }));

    // Assert
    expect(await screen.findByRole("header", { name: "Investment Banking Analyst" })).toBeOnTheScreen();
    expect(screen.queryByText(UNREACHABLE)).not.toBeOnTheScreen();
  });
});

describe("the deck of paths at the top of the portal", () => {
  const PATHS = {
    ...PORTAL,
    targetRole: "Investment Banker",
    matchPercent: 87,
    adjacentPaths: [
      { title: "Hedge Fund Research", fitPercent: 58 },
      { title: "Private Equity Analyst", fitPercent: 79 },
      { title: "Corporate Strategy", fitPercent: 64 },
      { title: "M&A Consultant", fitPercent: 71 },
    ],
  };
  const top = () => within(screen.getByTestId("path-card-top")).getByRole("header").props.children;
  const swipe = () => fireEvent(screen.getByLabelText("Career paths"), "accessibilityAction", { nativeEvent: { actionName: "increment" } });

  test("opens on the target role as a clean card: its person, the role and the match, with why underneath", async () => {
    // Arrange
    mockApi({ "GET /students/morgan": json(PATHS) });

    // Act
    await renderApp({ session: STUDENT, url: "/student" });
    await screen.findByTestId("path-card-top");

    // Assert
    expect(top()).toBe("Investment Banker");
    expect(within(screen.getByTestId("path-card-top")).getByText("87%")).toBeOnTheScreen();
    expect(within(screen.getByTestId("path-card-top")).queryByText("Matched on coursework and GPA.")).toBeNull();
    expect(screen.getByTestId("path-why")).toHaveTextContent("Matched on coursework and GPA.");
    expect(within(screen.getByTestId("path-card-top")).getByTestId("path-person").props.nativeID).toBe("105");
  });

  test("the target role's card shows its firms, the likeliest to take you first (most Freeman alumni hired)", async () => {
    // Arrange
    mockApi({
      "GET /students/morgan": json({
        ...PATHS,
        firms: [
          { name: "Stifel", mark: "SF", subtitle: "IB Analyst · Freeman pipeline school", favorite: true },
          { name: "Morgan Stanley", mark: "MS", subtitle: "M&A Analyst · NYC · 3 Freeman alumni", favorite: true },
          { name: "Goldman Sachs", mark: "GS", subtitle: "IB Summer Analyst · NYC · 5 Freeman alumni", favorite: true },
        ],
      }),
    });

    // Act
    await renderApp({ session: STUDENT, url: "/student" });
    await screen.findByTestId("path-card-top");

    // Assert
    const pile = screen.getByTestId("path-firms");
    expect(within(pile).getByRole("image", { name: "Goldman Sachs" })).toBeOnTheScreen();
    expect(pile.props.accessibilityLabel).toBe(
      "Most likely to take you: Goldman Sachs, 5 Freeman alumni; then Morgan Stanley, 3 Freeman alumni; then Stifel, Freeman pipeline",
    );
  });

  test("each swipe brings up the path next closest to it in match, and after the last comes the target again", async () => {
    // Arrange
    mockApi({ "GET /students/morgan": json(PATHS) });
    await renderApp({ session: STUDENT, url: "/student" });
    await screen.findByTestId("path-card-top");
    const seen = [top()];

    // Act
    for (let i = 0; i < 5; i += 1) {
      await act(async () => swipe());
      seen.push(top());
    }

    // Assert
    expect(seen).toEqual([
      "Investment Banker",
      "Private Equity Analyst",
      "M&A Consultant",
      "Corporate Strategy",
      "Hedge Fund Research",
      "Investment Banker",
    ]);
  });
});

describe("the header inside the app", () => {
  test("has the welcome's frozen frame in the middle, in place of the page's name", async () => {
    // Arrange
    mockApi({ "GET /students/morgan": json(PORTAL) });

    // Act
    await renderApp({ session: STUDENT, url: "/student" });
    await screen.findByRole("header", { name: "Investment Banking Analyst" });

    // Assert
    expect(screen.getByRole("image", { name: "Streetcar" })).toBeOnTheScreen();
  });
});

describe("this week, as a stack", () => {
  const WEEK = {
    ...PORTAL,
    weeklyActions: [
      { title: "Update resume headline", detail: "Swapped aspiring for analyst.", done: true },
      { title: "Submit 4 more IB applications", detail: "You're at 14.", done: false },
      { title: "Pre-register FINE 4150", detail: "Opens tomorrow.", done: false },
    ],
  };

  test("starts folded, every task in it, done ones marked, with a button to open it", async () => {
    // Arrange
    mockApi({ "GET /students/morgan": json(WEEK) });

    // Act
    await renderApp({ session: STUDENT, url: "/student" });
    await screen.findByTestId("week-stack");

    // Assert
    expect(screen.getAllByTestId("week-row", { includeHiddenElements: true })).toHaveLength(3);
    const boxes = screen.getAllByRole("checkbox", { includeHiddenElements: true });
    expect(boxes.map((r) => r.props.accessibilityState?.checked)).toEqual([true, false, false]);
    expect(screen.getByRole("button", { name: "Show all 3" })).toBeOnTheScreen();
  });

  test("Show all opens the stack into a list, and Show less folds it again", async () => {
    // Arrange
    mockApi({ "GET /students/morgan": json(WEEK) });
    await renderApp({ session: STUDENT, url: "/student" });
    await screen.findByTestId("week-stack");

    // Act
    await act(async () => fireEvent.press(screen.getByRole("button", { name: "Show all 3" })));
    const opened = screen.getByRole("button", { name: "Show less" });
    await act(async () => fireEvent.press(opened));

    // Assert
    expect(screen.getByRole("button", { name: "Show all 3" })).toBeOnTheScreen();
  });
});

describe("top firms", () => {
  test("in the card, the likeliest firm shows its logo on top of the pile, and the rest are read out after it", async () => {
    // Arrange
    mockApi({
      "GET /students/morgan": json({
        ...PORTAL,
        firms: [
          { name: "Goldman Sachs", mark: "GS", subtitle: "IB Summer Analyst · 5 Freeman alumni", favorite: true },
          { name: "Evercore", mark: "EV", subtitle: "New York", favorite: false },
        ],
      }),
    });

    // Act
    await renderApp({ session: STUDENT, url: "/student" });
    await screen.findByTestId("path-firms");

    // Assert
    const pile = screen.getByTestId("path-firms");
    expect(within(pile).getByRole("image", { name: "Goldman Sachs" })).toBeOnTheScreen();
    expect(pile.props.accessibilityLabel).toContain("then Evercore");
  });
});


describe("your goal, in Plan", () => {
  const SET = (role, company) => ({ targetRole: role, targetCompany: company });

  afterEach(async () => {
    await SecureStore.deleteItemAsync("streetcar.goal.morgan");
  });

  test("opens on your goal, set from your best fit and likeliest firm until you choose", async () => {
    // Arrange
    mockApi({ "GET /students/morgan": json(PORTAL), "GET /me/goal": json(null, 204) });

    // Act
    await renderApp({ session: STUDENT, url: "/student" });
    await screen.findByText("Your goal");

    // Assert
    expect(screen.getByRole("button", { name: "Target role: Investment Banking Analyst. Change" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Target company: Evercore. Change" })).toBeOnTheScreen();
    expect(screen.getByText("Roles by current fit")).toBeOnTheScreen();
  });

  test("a goal the server holds replaces that starting point", async () => {
    // Arrange
    mockApi({ "GET /students/morgan": json(PORTAL), "GET /me/goal": json(SET("Equity Research", "Evercore")) });

    // Act
    await renderApp({ session: STUDENT, url: "/student" });

    // Assert
    expect(await screen.findByRole("button", { name: "Target role: Equity Research. Change" })).toBeOnTheScreen();
  });

  test("a role set by onboarding, with no company yet, shows beside the likeliest firm (SCRUM-173)", async () => {
    // Arrange
    mockApi({ "GET /students/morgan": json(PORTAL), "GET /me/goal": json(SET("Equity Research", null)) });

    // Act
    await renderApp({ session: STUDENT, url: "/student" });

    // Assert
    expect(await screen.findByRole("button", { name: "Target role: Equity Research. Change" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Target company: Evercore. Change" })).toBeOnTheScreen();
  });

  test("choosing a target role and company sends them to the server and marks that role's card", async () => {
    // Arrange
    const fetchMock = mockApi({
      "GET /students/morgan": json(PORTAL),
      "GET /me/goal": json(null, 204),
      "PUT /me/goal": (init) => json(JSON.parse(init.body)),
    });
    await renderApp({ session: STUDENT, url: "/student" });
    await screen.findByText("Your goal");

    // Act
    await fireEvent.press(screen.getByRole("button", { name: "Target role: Investment Banking Analyst. Change" }));
    await fireEvent.press(screen.getByRole("button", { name: "Equity Research, 74% fit" }));
    await fireEvent.press(screen.getByRole("button", { name: "Target company: Evercore. Change" }));
    await fireEvent.press(screen.getByRole("button", { name: "Evercore" }));

    // Assert
    expect(screen.getByRole("button", { name: "Target role: Equity Research. Change" })).toBeOnTheScreen();
    expect(bodiesSent(fetchMock, "PUT", "/me/goal").at(-1)).toEqual(SET("Equity Research", "Evercore"));
    const marked = screen.getAllByTestId("your-target", { includeHiddenElements: true });
    expect(marked).toHaveLength(1);
  });

  test("a goal the server refuses goes back to what it was, and the card says it could not save", async () => {
    // Arrange
    mockApi({
      "GET /students/morgan": json(PORTAL),
      "GET /me/goal": json(SET("Equity Research", "Evercore")),
      "PUT /me/goal": json({ message: "No" }, 500),
    });
    await renderApp({ session: STUDENT, url: "/student" });
    await screen.findByRole("button", { name: "Target role: Equity Research. Change" });

    // Act
    await fireEvent.press(screen.getByRole("button", { name: "Target role: Equity Research. Change" }));
    await fireEvent.press(screen.getByRole("button", { name: "Investment Banking Analyst, 82% fit" }));

    // Assert
    expect(await screen.findByText("Could not save that. Check your connection and try again.")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Target role: Equity Research. Change" })).toBeOnTheScreen();
  });

  test("a goal kept on this phone is uploaded when the server has none, then deleted from the phone", async () => {
    // Arrange
    const forgotten = jest.spyOn(SecureStore, "deleteItemAsync");
    await SecureStore.setItemAsync("streetcar.goal.morgan", JSON.stringify({ role: "Equity Research", company: "Evercore" }));
    const fetchMock = mockApi({
      "GET /students/morgan": json(PORTAL),
      "GET /me/goal": json(null, 204),
      "PUT /me/goal": (init) => json(JSON.parse(init.body)),
    });

    // Act
    await renderApp({ session: STUDENT, url: "/student" });

    // Assert
    expect(await screen.findByRole("button", { name: "Target role: Equity Research. Change" })).toBeOnTheScreen();
    expect(bodiesSent(fetchMock, "PUT", "/me/goal")).toEqual([SET("Equity Research", "Evercore")]);
    await waitFor(() => expect(forgotten).toHaveBeenCalledWith("streetcar.goal.morgan"));
    expect(await SecureStore.getItemAsync("streetcar.goal.morgan")).toBeNull();
  });

  test("a goal kept on this phone stays there when the server cannot be reached", async () => {
    // Arrange
    await SecureStore.setItemAsync("streetcar.goal.morgan", JSON.stringify({ role: "Equity Research", company: "Evercore" }));
    const fetchMock = mockApi({
      "GET /students/morgan": json(PORTAL),
      "GET /me/goal": json(null, 204),
      "PUT /me/goal": json({ message: "Down" }, 503),
    });

    // Act
    await renderApp({ session: STUDENT, url: "/student" });
    await screen.findByText("Your goal");
    await waitFor(() => expect(bodiesSent(fetchMock, "PUT", "/me/goal")).toHaveLength(1));

    // Assert
    expect(await SecureStore.getItemAsync("streetcar.goal.morgan")).not.toBeNull();
  });
});

describe("the API's prose on the portal", () => {
  test("reads with colons, not long dashes", async () => {
    // Arrange
    mockApi({
      "GET /students/morgan": json({
        ...PORTAL,
        matchBasis: "Your GPA put you right there — five made it.",
      }),
    });

    // Act
    await renderApp({ session: STUDENT, url: "/student" });
    await screen.findByRole("header", { name: "Investment Banking Analyst" });

    // Assert
    expect(screen.getByTestId("path-why")).toHaveTextContent("Your GPA put you right there: five made it.");
  });
});

describe("the website's sections on the portal", () => {
  const FULL = {
    ...PORTAL,
    concerns: [{ title: "Goldman Round 2", detail: "Unsure how to prepare.", tone: "amber" }],
    strategies: [{ number: "01", text: "Lead with your modeling coursework" }],
  };

  test("shows concerns, and no strategies", async () => {
    // Arrange
    mockApi({ "GET /students/morgan": json(FULL) });

    // Act
    await renderApp({ session: STUDENT, url: "/student" });
    await screen.findByText("Goldman Round 2.");

    // Assert
    expect(screen.queryByText("Lead with your modeling coursework")).toBeNull();
    expect(screen.queryByText("Strategies for me")).toBeNull();
  });
});

describe("this week's meta line and done count", () => {
  const WEEK = {
    ...PORTAL,
    weeklyActions: [
      { key: "update-resume-headline", title: "Update resume headline", detail: "Swapped aspiring for analyst.", meta: "Done Monday", done: true },
      { key: "submit-4-more-ib-applications", title: "Submit 4 more IB applications", detail: "You're at 14.", meta: "Due Friday — 2 left", done: false },
      { key: "pre-register-fine-4150", title: "Pre-register FINE 4150", detail: "Opens tomorrow.", meta: "Registrar", done: false },
    ],
  };

  afterEach(async () => {
    await backToRealTimers();
  });

  test("each task shows its meta line, and the stack says how many are done", async () => {
    // Arrange
    mockApi({ "GET /students/morgan": json(WEEK) });

    // Act
    await renderApp({ session: STUDENT, url: "/student" });
    await screen.findByTestId("week-stack");

    // Assert
    expect(screen.getByTestId("week-done")).toHaveTextContent("1 of 3 done");
    const metas = screen.getAllByTestId("week-meta", { includeHiddenElements: true });
    expect(metas.map((m) => m.props.children)).toEqual(["Done Monday", "Due Friday: 2 left", "Registrar"]);
    const rows = screen.getAllByTestId("week-text", { includeHiddenElements: true });
    expect(rows[1].props.accessibilityLabel).toBe("Submit 4 more IB applications. You're at 14. Due Friday: 2 left");
  });

  test("the done count stays with the list as the stack opens", async () => {
    // Arrange
    mockApi({ "GET /students/morgan": json(WEEK) });
    await renderApp({ session: STUDENT, url: "/student" });
    await screen.findByTestId("week-stack");

    // Act
    await fireEvent.press(screen.getByRole("button", { name: "Show all 3" }));

    // Assert
    expect(screen.getByRole("button", { name: "Show less" })).toBeOnTheScreen();
    expect(screen.getByTestId("week-done")).toHaveTextContent("1 of 3 done");
    expect(screen.getAllByTestId("week-meta", { includeHiddenElements: true })).toHaveLength(3);
  });

  test("ticking a task saves it, marks it checked and counts it", async () => {
    // Arrange
    const saved = WEEK.weeklyActions.map((a, i) => (i === 1 ? { ...a, done: true, meta: "Done Dec 7" } : a));
    const fetch = mockApi({
      "GET /students/morgan": json(WEEK),
      "PUT /me/weekly-actions/submit-4-more-ib-applications": json(saved),
    });
    await renderApp({ session: STUDENT, url: "/student" });
    await screen.findByTestId("week-stack");
    const box = screen.getByRole("checkbox", { name: "Mark Submit 4 more IB applications done" });
    expect(box).toBeOnTheScreen();

    // Act
    await fireEvent.press(box);

    // Assert
    expect(screen.getByTestId("week-done")).toHaveTextContent("2 of 3 done");
    expect(bodiesSent(fetch, "PUT", "/me/weekly-actions/submit-4-more-ib-applications")).toEqual([{ done: true }]);
    expect(
      await screen.findByRole("checkbox", { name: "Mark Submit 4 more IB applications not done", checked: true }),
    ).toBeOnTheScreen();
    expect(screen.getAllByTestId("week-meta", { includeHiddenElements: true })[1]).toHaveTextContent("Done Dec 7");
  });

  test("a failed save puts the check back and says so", async () => {
    // Arrange
    mockApi({
      "GET /students/morgan": json(WEEK),
      "PUT /me/weekly-actions/submit-4-more-ib-applications": () => {
        throw new TypeError("Network request failed");
      },
    });
    await renderApp({ session: STUDENT, url: "/student" });
    await screen.findByTestId("week-stack");

    // Act
    await fireEvent.press(screen.getByRole("checkbox", { name: "Mark Submit 4 more IB applications done" }));

    // Assert
    expect(await screen.findByText("Could not save that. Please try again.")).toBeOnTheScreen();
    expect(screen.getByTestId("week-done")).toHaveTextContent("1 of 3 done");
    expect(screen.getByRole("checkbox", { name: "Mark Submit 4 more IB applications done" })).toBeOnTheScreen();
  });

  test("Add an action opens a form, saves the new task and counts it", async () => {
    // Arrange
    jest.useFakeTimers({ now: new Date(2026, 11, 7, 9, 0) });
    const mine = { key: "c-7", title: "Call the career center", detail: "Ask about Superday", meta: "Due Fri", done: false };
    const fetch = mockApi({
      "GET /students/morgan": json(WEEK),
      "POST /me/weekly-actions": json([...WEEK.weeklyActions, mine]),
    });
    await renderApp({ session: STUDENT, url: "/student" });
    await screen.findByTestId("week-stack");
    await fireEvent.press(screen.getByRole("button", { name: "Add an action" }));

    // Act
    await fireEvent.changeText(screen.getByLabelText("Title"), "Call the career center");
    await fireEvent.changeText(screen.getByLabelText("Details"), "Ask about Superday");
    await fireEvent.press(screen.getByRole("button", { name: "Due, Not set" }));
    await fireEvent.press(screen.getByRole("button", { name: "Fri, Dec 11" }));
    await fireEvent.press(screen.getByRole("button", { name: "Done" }));
    await fireEvent.press(screen.getByRole("button", { name: "Save" }));

    // Assert
    expect(bodiesSent(fetch, "POST", "/me/weekly-actions")).toEqual([
      { title: "Call the career center", detail: "Ask about Superday", due: "Fri, Dec 11" },
    ]);
    await waitFor(() => expect(screen.getByTestId("week-done")).toHaveTextContent("1 of 4 done"));
    expect(screen.getByRole("button", { name: "Remove Call the career center", includeHiddenElements: true })).toBeOnTheScreen();
  });

  test("a refused add shows the server's message and keeps the form", async () => {
    // Arrange
    mockApi({
      "GET /students/morgan": json(WEEK),
      "POST /me/weekly-actions": json({ message: "Give the action a title." }, 400),
    });
    await renderApp({ session: STUDENT, url: "/student" });
    await screen.findByTestId("week-stack");
    await fireEvent.press(screen.getByRole("button", { name: "Add an action" }));

    // Act
    await fireEvent.press(screen.getByRole("button", { name: "Save" }));

    // Assert
    expect(await screen.findByText("Give the action a title.")).toBeOnTheScreen();
    expect(screen.getByLabelText("Title")).toBeOnTheScreen();
  });

  test("Remove takes a custom task off the stack", async () => {
    // Arrange
    const mine = { key: "c-7", title: "Call the career center", detail: "", meta: "Due Fri", done: false };
    const fetch = mockApi({
      "GET /students/morgan": json({ ...WEEK, weeklyActions: [...WEEK.weeklyActions, mine] }),
      "DELETE /me/weekly-actions/c-7": json(WEEK.weeklyActions),
    });
    await renderApp({ session: STUDENT, url: "/student" });
    await screen.findByTestId("week-stack");

    // Act
    await fireEvent.press(
      screen.getByRole("button", { name: "Remove Call the career center", includeHiddenElements: true }),
    );

    // Assert
    await waitFor(() => expect(screen.getByTestId("week-done")).toHaveTextContent("1 of 3 done"));
    expect(fetch).toHaveBeenCalledWith("http://api.test/me/weekly-actions/c-7", expect.objectContaining({ method: "DELETE" }));
  });
});

describe("the portal's head and its shortcuts", () => {
  const FULL = {
    ...PORTAL,
    conversations: [
      { initials: "SK", name: "Sarah Kim", role: "Associate, Evercore", snippet: "Happy to chat.", status: "reply", statusLabel: "Replied", meta: "Freeman '19", time: "2h", unread: true },
    ],
  };

  afterEach(async () => {
    await backToRealTimers();
  });

  test("the hero stands in for the old welcome and its three shortcuts", async () => {
    // Arrange
    mockApi({ "GET /students/morgan": json(FULL) });

    // Act
    await renderApp({ session: STUDENT, url: "/student" });
    await screen.findByTestId("tour-target-hero");

    // Assert
    expect(screen.queryByTestId("portal-header")).toBeNull();
    expect(screen.queryByText("Welcome back, Morgan.")).toBeNull();
    for (const name of ["Log a move", "Book with Bill", "View fingerprint"]) {
      expect(screen.queryByRole("button", { name })).toBeNull();
    }
  });
});
