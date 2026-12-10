import { ScrollView, StyleSheet, View } from "react-native";
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react-native";
import * as SecureStore from "expo-secure-store";
import { clockTime } from "../lib/advisingMeeting";
import { markTourDue, tourKey } from "../lib/useGuide";
import { ADVISOR, ALUMNI, STUDENT, backToRealTimers, json, mockApi, renderApp } from "../testing/renderApp";

/* Dawn's tour of the redesigned places (S26, A11): the student's four steps across
   My Path and Courses, and the advisor's three on Today. Names are fixtures. */

/* the portal as GET /students/morgan gives it: 87% to the target role, 74% to the goal the student chose */
const PORTAL = {
  name: "Morgan Lee",
  targetRole: "Investment Banker",
  matchPercent: 87,
  adjacentPaths: [{ title: "Private Equity Analyst", fitPercent: 74 }],
  firms: [],
};
const STUDENT_ROUTES = {
  "GET /students/morgan": json(PORTAL),
  "GET /me/goal": json({ targetRole: "Private Equity Analyst", targetCompany: "Lazard" }),
};

const BILL = { ...ADVISOR, displayName: "Bill Hudlow" };
/** Today's board with one session still to come, `hours` from now, with Michael. */
function advisorRoutes({ hours = 3, sessions = true } = {}) {
  const startsAt = new Date(Date.now() + hours * 3_600_000).toISOString();
  const board = sessions
    ? [{ id: 2, studentId: 12, studentName: "Michael Weild", initials: "MW", startsAt, tags: [], notes: null, endedAt: null }]
    : [];
  return {
    startsAt,
    routes: {
      "GET /advisors/bill/dashboard": json({
        advisor: { studentCount: 1, appointmentCount: board.length },
        schedule: board.map((a) => ({ id: String(a.id), studentId: String(a.studentId), studentName: a.studentName, time: "1:00 PM", tags: [] })),
        alumniRadar: [],
      }),
      "GET /advisor/appointments": json(board),
    },
  };
}

/* Jest has no layout engine: measureInWindow answers with the box each test names for a view */
const boxes = {};
beforeEach(() => {
  for (const key of Object.keys(boxes)) delete boxes[key];
  jest.spyOn(View.prototype, "measureInWindow").mockImplementation(function (done) {
    done(...(boxes[this.props?.testID] ?? [0, 0, 0, 0]));
  });
});
afterEach(async () => {
  await backToRealTimers();
});

const guide = () => screen.findByTestId("dawn-guide");
const title = (card) => within(card).getByRole("header").props.children;
const next = async () => fireEvent.press(within(await guide()).getByRole("button", { name: "Next" }));
const back = async () => fireEvent.press(within(await guide()).getByRole("button", { name: "Back" }));
const lineOf = (card) => within(card).getByTestId("dawn-line").props.accessibilityLabel;
const countOf = (node) => [].concat(within(node).getByTestId("tour-count").props.children).join("");

describe("Dawn's student tour", () => {
  test("introduces herself, then four steps on the real fit for the goal's role", async () => {
    // Arrange
    mockApi(STUDENT_ROUTES);
    await markTourDue(STUDENT);
    await renderApp({ session: STUDENT, url: "/student" });
    const intro = await guide();
    const introTitle = title(intro);
    const introCounter = within(intro).queryByTestId("tour-count");
    const seen = [];

    // Act
    for (let step = 0; step < 4; step += 1) {
      await next();
      const card = await guide();
      /* the goal comes from GET /me/goal after the portal: the first two lines carry its fit */
      if (step < 2) await waitFor(() => expect(lineOf(card)).toContain("74%"));
      seen.push({ title: title(card), body: lineOf(card), count: countOf(card) });
    }

    // Assert
    expect(introTitle).toBe("Hi, I'm Dawn.");
    expect(introCounter).toBeNull();
    expect(seen).toEqual([
      {
        title: "The match score, and its alternatives",
        body: "74% to Private Equity Analyst, but the adjacent paths sit right beside it. You see a ranked set of options, never a single verdict.",
        count: "1 of 4",
      },
      {
        title: "Courses ranked by fit",
        body: "Recommended for you: the Spring 2027 courses that move your 74% most, best fit first. Heart one to put it in your plan.",
        count: "2 of 4",
      },
      {
        title: "The advisor is already in the loop",
        body: "Your sessions with your advisor run off this same record. You walk in and the conversation starts at the real problem instead of the catch-up.",
        count: "3 of 4",
      },
      {
        title: "Now switch sides",
        body: "Open your account from your character at the top right and sign out, then sign back in as your advisor to see what the advisor gets.",
        count: "4 of 4",
      },
    ]);
    expect(within(await guide()).getByRole("button", { name: "Got it" })).toBeOnTheScreen();
  });

  test("Next on the courses step switches to the Courses tab, and Next again comes back to My Path", async () => {
    // Arrange
    mockApi(STUDENT_ROUTES);
    await markTourDue(STUDENT);
    await renderApp({ session: STUDENT, url: "/student" });
    await guide();
    await next();
    expect(screen).toHavePathname("/student");

    // Act
    await next();
    const onCourses = countOf(screen.getByTestId("dawn-guide"));
    await waitFor(() => expect(screen).toHavePathname("/student/courses"));
    await next();

    // Assert
    expect(onCourses).toBe("2 of 4");
    await waitFor(() => expect(screen).toHavePathname("/student"));
    expect(title(await guide())).toBe("The advisor is already in the loop");
  });

  test("Back from the courses step returns to My Path and its step", async () => {
    // Arrange
    mockApi(STUDENT_ROUTES);
    await markTourDue(STUDENT);
    await renderApp({ session: STUDENT, url: "/student" });
    await guide();
    await next();
    await next();
    await waitFor(() => expect(screen).toHavePathname("/student/courses"));

    // Act
    await back();

    // Assert
    await waitFor(() => expect(screen).toHavePathname("/student"));
    expect(title(await guide())).toBe("The match score, and its alternatives");
    expect(countOf(screen.getByTestId("dawn-guide"))).toBe("1 of 4");
  });

  test("a measured target is ringed and the rest dimmed; a step whose place is not measured shows only the card", async () => {
    // Arrange
    boxes["tour-target-hero"] = [16, 120, 358, 210];
    mockApi(STUDENT_ROUTES);
    await markTourDue(STUDENT);
    await renderApp({ session: STUDENT, url: "/student" });
    const hero = await screen.findByTestId("tour-target-hero");
    await act(async () => hero.props.onLayout({ nativeEvent: { layout: {} } }));
    await guide();
    const ringOnIntro = screen.queryByTestId("tour-ring");

    // Act
    await next();
    const ring = screen.getByTestId("tour-ring");
    const dims = screen.getAllByTestId("tour-dim");
    await next();
    await next();
    await next();
    const accountCard = await guide();

    // Assert
    expect(ringOnIntro).toBeNull();
    expect(ring).toHaveStyle({ left: 10, top: 114, width: 370, height: 222 });
    expect(dims).toHaveLength(4);
    expect(title(accountCard)).toBe("Now switch sides");
    expect(countOf(accountCard)).toBe("4 of 4");
    expect(screen.queryByTestId("tour-ring")).toBeNull();
    expect(within(accountCard).getByRole("button", { name: "Back" })).toBeOnTheScreen();
    expect(within(accountCard).getByRole("button", { name: "Got it" })).toBeOnTheScreen();
  });

  test("back to the hero step, My Path scrolls back to the top so the hero is on screen", async () => {
    // Arrange
    const scrollTo = jest.spyOn(ScrollView.prototype, "scrollTo");
    mockApi({ ...STUDENT_ROUTES, "GET /me/appointments": json([]), "GET /chat/conversations": json([]), "GET /me/alumni": json([]) });
    await markTourDue(STUDENT);
    await renderApp({ session: STUDENT, url: "/student" });
    await next();
    await next();
    await waitFor(() => expect(screen).toHavePathname("/student/courses"));
    scrollTo.mockClear();

    // Act
    await back();

    // Assert
    await waitFor(() => expect(screen).toHavePathname("/student"));
    await waitFor(() => expect(scrollTo).toHaveBeenCalledWith(expect.objectContaining({ y: 0 })));
    expect(title(await guide())).toBe("The match score, and its alternatives");
  });

  test("the courses step opens Courses on Spring 2027 and scrolls Recommended for you on screen (S26)", async () => {
    // Arrange
    const scrollTo = jest.spyOn(ScrollView.prototype, "scrollTo");
    scrollTo.mockClear();
    mockApi(STUDENT_ROUTES);
    await markTourDue(STUDENT);
    await renderApp({ session: STUDENT, url: "/student" });
    await next();

    // Act
    await next();
    await waitFor(() => expect(screen).toHavePathname("/student/courses"));
    await fireEvent(await screen.findByTestId("catalogue-place"), "layout", {
      nativeEvent: { layout: { x: 0, y: 520, width: 358, height: 2400 } },
    });
    await fireEvent(await screen.findByTestId("recommended-place"), "layout", {
      nativeEvent: { layout: { x: 0, y: 260, width: 358, height: 240 } },
    });

    // Assert
    expect(screen).toHaveSearchParams(expect.objectContaining({ term: "202710", tab: "catalogue" }));
    await waitFor(() => expect(scrollTo).toHaveBeenCalledWith(expect.objectContaining({ y: 764 })));
    expect(title(await guide())).toBe("Courses ranked by fit");
  });

  test("the sessions step scrolls Advising sessions on screen and rings it, coming from Courses or back from the last step", async () => {
    // Arrange
    const scrollTo = jest.spyOn(ScrollView.prototype, "scrollTo");
    scrollTo.mockClear();
    /* where the section sits in the window once the page has scrolled to it */
    boxes["tour-target-sessions"] = [16, 140, 358, 300];
    mockApi({ ...STUDENT_ROUTES, "GET /me/appointments": json([]), "GET /chat/conversations": json([]), "GET /me/alumni": json([]) });
    await markTourDue(STUDENT);
    await renderApp({ session: STUDENT, url: "/student" });
    await screen.findByTestId("tour-target-sessions");
    await fireEvent(screen.getByTestId("sessions-place"), "layout", {
      nativeEvent: { layout: { x: 0, y: 1240, width: 358, height: 640 } },
    });
    await next();
    await next();
    await waitFor(() => expect(screen).toHavePathname("/student/courses"));
    expect(scrollTo).not.toHaveBeenCalledWith(expect.objectContaining({ y: 1240 }));

    // Act
    await next();
    await waitFor(() => expect(scrollTo).toHaveBeenCalledWith(expect.objectContaining({ y: 1240 })));
    const forward = { title: title(await guide()), ring: StyleSheet.flatten((await screen.findByTestId("tour-ring")).props.style) };
    await next();
    scrollTo.mockClear();
    await back();

    // Assert
    expect(screen).toHavePathname("/student");
    expect(forward.title).toBe("The advisor is already in the loop");
    expect(forward.ring).toEqual(expect.objectContaining({ left: 10, top: 134, width: 370, height: 312 }));
    await waitFor(() => expect(scrollTo).toHaveBeenCalledWith(expect.objectContaining({ y: 1240 })));
    expect(title(await guide())).toBe("The advisor is already in the loop");
    expect(await screen.findByTestId("tour-ring")).toHaveStyle({ left: 10, top: 134, width: 370, height: 312 });
  });

  test("when the portal cannot be read, the tour waits for the next launch", async () => {
    // Arrange
    mockApi({ "GET /students/morgan": json({ message: "down" }, 500) });
    await markTourDue(STUDENT);

    // Act
    await renderApp({ session: STUDENT, url: "/student" });

    // Assert
    expect((await screen.findAllByTestId("tab-icon", { includeHiddenElements: true })).length).toBeGreaterThan(0);
    await waitFor(() => expect(screen.queryByTestId("dawn-guide")).toBeNull());
    expect(await SecureStore.getItemAsync(tourKey(STUDENT))).toBe("due");
  });

  test("the close X puts her away and marks the tour seen", async () => {
    // Arrange
    mockApi(STUDENT_ROUTES);
    await markTourDue(STUDENT);
    await renderApp({ session: STUDENT, url: "/student" });
    await next();
    const close = within(await guide()).getByRole("button", { name: "Skip walkthrough" });

    // Act
    await fireEvent.press(close);

    // Assert
    expect(close).toHaveStyle({ minWidth: 44, minHeight: 44 });
    expect(screen.queryByTestId("dawn-guide")).toBeNull();
    expect(await SecureStore.getItemAsync(tourKey(STUDENT))).toBe("seen");
  });
});

describe("Dawn's advisor tour", () => {
  test("names the advisor and the real next meeting, then the concerns and the radar", async () => {
    // Arrange
    const { routes, startsAt } = advisorRoutes();
    mockApi(routes);
    await markTourDue(BILL);
    await renderApp({ session: BILL, url: "/advisor" });
    await guide();
    const seen = [];

    // Act
    for (let step = 0; step < 3; step += 1) {
      await next();
      const card = await guide();
      seen.push({ title: title(card), body: lineOf(card), count: countOf(card) });
    }

    // Assert
    expect(seen).toEqual([
      {
        title: "Whoever is next, already briefed",
        body: `Bill opens Today and the card for the ${clockTime(new Date(startsAt))} is ready: Michael's goal, fit and agenda. When the meeting ends, it moves on to the next student by itself.`,
        count: "1 of 3",
      },
      {
        title: "What the student is actually worried about",
        body: "On the prep sheet, in the student's own words from My Path. The session starts at the real problem instead of the catch-up.",
        count: "2 of 3",
      },
      {
        title: "Alumni radar",
        body: "Recent alumni role changes matched against open student tracks, with an intro ready to draft. This is the network working without anyone remembering to check it.",
        count: "3 of 3",
      },
    ]);
    expect(within(await guide()).getByRole("button", { name: "Got it" })).toBeOnTheScreen();
  });

  test("with no meeting left today, the first step speaks generally", async () => {
    // Arrange
    const { routes } = advisorRoutes({ sessions: false });
    mockApi(routes);
    await markTourDue(BILL);
    await renderApp({ session: BILL, url: "/advisor" });
    await guide();

    // Act
    await next();

    // Assert
    const card = await guide();
    expect(lineOf(card)).toBe(
      "Bill opens Today and the card for the next meeting is ready: the student's goal, fit and agenda. When the meeting ends, it moves on to the next student by itself.",
    );
    expect(countOf(card)).toBe("1 of 3");
  });

  test("each step scrolls its place on Today on screen: the next-up card, the concerns, then the radar", async () => {
    // Arrange: Today's page starts 100 pt down the window; the places sit lower in it
    const { routes } = advisorRoutes();
    const record = {
      id: 12, name: "Michael Weild", email: "michael@tulane.edu", classYear: null,
      submissions: [], conversations: [], appointments: [], applications: [], resume: null, hasResume: false, concerns: [],
    };
    mockApi({ ...routes, "GET /advisor/students/12": json(record) });
    Object.assign(boxes, {
      "today-page": [0, 100, 390, 744],
      "tour-target-next-up": [16, 700, 358, 300],
      "tour-target-concerns": [16, 1400, 358, 200],
      "tour-target-radar": [16, 2300, 358, 260],
    });
    const scrollTo = jest.spyOn(ScrollView.prototype, "scrollTo");
    await markTourDue(BILL);
    await renderApp({ session: BILL, url: "/advisor" });
    await screen.findByTestId("tour-target-concerns");
    await guide();
    scrollTo.mockClear();
    const ys = [];

    // Act
    for (let step = 0; step < 3; step += 1) {
      await next();
      await waitFor(() => expect(scrollTo).toHaveBeenCalled());
      ys.push(scrollTo.mock.calls.at(-1)[0].y);
      scrollTo.mockClear();
    }

    // Assert: each place 16 pt under the top of the page
    expect(ys).toEqual([700 - 100 - 16, 1400 - 100 - 16, 2300 - 100 - 16]);
  });

  test("with no meeting left today, the first step scrolls Today back to the top", async () => {
    // Arrange
    const { routes } = advisorRoutes({ sessions: false });
    mockApi(routes);
    Object.assign(boxes, { "today-page": [0, 100, 390, 744] });
    const scrollTo = jest.spyOn(ScrollView.prototype, "scrollTo");
    await markTourDue(BILL);
    await renderApp({ session: BILL, url: "/advisor" });
    await guide();
    scrollTo.mockClear();

    // Act
    await next();

    // Assert
    await waitFor(() => expect(scrollTo).toHaveBeenCalledWith(expect.objectContaining({ y: 0 })));
  });

  test("Got it on the last step puts her away and marks the tour seen", async () => {
    // Arrange
    const { routes } = advisorRoutes();
    mockApi(routes);
    await markTourDue(BILL);
    await renderApp({ session: BILL, url: "/advisor" });
    await next();
    await next();
    await next();

    // Act
    await fireEvent.press(within(await guide()).getByRole("button", { name: "Got it" }));

    // Assert
    expect(screen.queryByTestId("dawn-guide")).toBeNull();
    expect(await SecureStore.getItemAsync(tourKey(BILL))).toBe("seen");
  });
});

describe("Dawn and the alumni", () => {
  test("an alum is never toured, even with the tour due", async () => {
    // Arrange
    mockApi({});
    await markTourDue(ALUMNI);

    // Act
    await renderApp({ session: ALUMNI, url: "/alumni/me" });

    // Assert
    expect((await screen.findAllByTestId("tab-icon", { includeHiddenElements: true })).length).toBeGreaterThan(0);
    expect(screen.queryByTestId("dawn-guide")).toBeNull();
  });
});
