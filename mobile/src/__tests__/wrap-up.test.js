import { act, fireEvent, screen, waitFor, within } from "@testing-library/react-native";
import { ADVISOR, backToRealTimers, bodiesSent, json, mockApi, renderApp } from "../testing/renderApp";

/* Today reads the latest conversations from the live chat; its stream stays shut */
jest.unmock("../lib/chatApi");
jest.mock("../lib/chatStream", () => ({ openStream: () => () => {} }));

/* Avery's day at 12:14 PM on Dec 7, 2026 (the phone's local time): Alex at 10:00 is
   finished, Morgan's 11:30 is under way in a huddle, Riley at 2:00 PM is next. Names are fixtures. */
const NOW = new Date(2026, 11, 7, 12, 14);
const at = (h, m) => new Date(2026, 11, 7, h, m).toISOString();
const AVERY = { ...ADVISOR, displayName: "Avery Stone" };

const ALEX = { id: 1, studentId: 11, studentName: "Alex Park", initials: "AP", startsAt: at(10, 0), tags: [], notes: null, endedAt: at(10, 30) };
const MORGAN_SESSION = {
  id: 2, studentId: 12, studentName: "Morgan Thibodaux", initials: "MT", startsAt: at(11, 30),
  tags: ["Round 2 prep", "Resume review"], notes: null, endedAt: null,
};
const RILEY_SESSION = { id: 3, studentId: 13, studentName: "Riley Boudreaux", initials: "RB", startsAt: at(14, 0), tags: [], notes: null, endedAt: null };
const BOARD = [ALEX, MORGAN_SESSION, RILEY_SESSION];

const DASHBOARD = {
  advisor: { studentCount: 3, appointmentCount: 3 },
  schedule: [1, 2, 3].map((id) => ({ id: String(id), studentId: String(10 + id), studentName: "x", time: "1:00 PM", tags: [] })),
  alumniRadar: [],
};

const record = (id, name) => ({
  id, name, email: "x@tulane.edu", classYear: "Junior",
  submissions: [], conversations: [], appointments: [], applications: [], resume: null, hasResume: false, concerns: [],
});

const huddleWith = (other) => ({
  appointmentId: other.appointmentId,
  startsAt: at(11, 30),
  endsAt: at(12, 0),
  you: { id: 1, name: "Avery Stone", initials: "AS", role: "ADVISOR", character: null, joined: true },
  with: { character: null, joined: true, ...other.person },
});

/** The huddle with Morgan, for the 11:30 session. */
const MORGAN_HUDDLE = huddleWith({ appointmentId: 2, person: { id: 12, name: "Morgan Thibodaux", initials: "MT", role: "STUDENT" } });

/** An ad hoc huddle with an alum, booked as session 7 (A18). */
const ALUM_HUDDLE = huddleWith({ appointmentId: 7, person: { id: 30, name: "Jules Landry", initials: "JL", role: "ALUMNI" } });

/**
 * The advisor's API. The wrap-up of session 2 marks it ended on the board and ends
 * the huddle, as the server does; `finish` overrides its answer.
 */
function day({ huddle = MORGAN_HUDDLE, board = BOARD, finish } = {}) {
  let ended = false;
  const finishAnswer = finish ?? (() => {
    ended = true;
    return json({ finished: { ...MORGAN_SESSION, endedAt: at(12, 14) }, next: null });
  });
  return {
    "GET /advisors/bill/dashboard": json(DASHBOARD),
    "GET /advisor/appointments": () =>
      json(ended ? board.map((a) => (a.id === 2 ? { ...a, endedAt: at(12, 14) } : a)) : board),
    "GET /advisor/students/12": json(record(12, "Morgan Thibodaux")),
    "GET /advisor/students/13": json(record(13, "Riley Boudreaux")),
    "GET /advisor/students": json([]),
    "GET /advisor/logs": json([]),
    "GET /chat/conversations": json([]),
    "GET /me/huddle": () => json(ended ? null : huddle, ended ? 204 : 200),
    "POST /advisor/appointments/2/finish": finishAnswer,
    "GET /resumes/3": json({ header: { name: "Morgan Thibodaux", contactLine: "morgan@tulane.edu" }, sections: [], fileName: "resume.pdf", updatedAt: at(9, 0) }),
  };
}

const openWrapUp = async (api = day(), now = NOW) => {
  jest.useFakeTimers({ now });
  const fetchMock = mockApi(api);
  await renderApp({ session: AVERY, url: "/advisor?wrap=2" });
  await screen.findByText("Wrap up with Morgan.");
  return fetchMock;
};

describe("the advisor's wrap-up", () => {
  afterEach(async () => {
    await backToRealTimers();
  });

  test("Finish meeting on the pinned huddle opens the wrap-up for its session", async () => {
    // Arrange
    jest.useFakeTimers({ now: NOW });
    mockApi(day());
    await renderApp({ session: AVERY, url: "/advisor" });
    const finish = await screen.findByRole("button", { name: "Finish meeting" });

    // Act
    await fireEvent.press(finish);

    // Assert
    expect(await screen.findByText("Wrap up with Morgan.")).toBeOnTheScreen();
    expect(screen).toHaveSearchParams({ wrap: "2" });
  });

  test("Finish meeting from a pushed screen goes back to Today with the wrap-up", async () => {
    // Arrange
    jest.useFakeTimers({ now: NOW });
    mockApi(day());
    await renderApp({ session: AVERY, url: "/resumes/3" });
    const finish = await screen.findByRole("button", { name: "Finish meeting" });

    // Act
    await fireEvent.press(finish);

    // Assert
    expect(await screen.findByText("Wrap up with Morgan.")).toBeOnTheScreen();
    expect(screen).toHavePathname("/advisor");
    expect(screen).toHaveSearchParams({ wrap: "2" });
  });

  test("an advisor in a huddle with an alum gets Finish meeting too, wrapping up with the alum", async () => {
    // Arrange
    jest.useFakeTimers({ now: NOW });
    mockApi(day({ huddle: ALUM_HUDDLE }));
    await renderApp({ session: AVERY, url: "/advisor" });
    const finish = await screen.findByRole("button", { name: "Finish meeting" });

    // Act
    await fireEvent.press(finish);

    // Assert
    expect(await screen.findByText("Wrap up with Jules.")).toBeOnTheScreen();
    expect(screen).toHaveSearchParams({ wrap: "7" });
  });

  test("the wrap-up names the session, its tags and every field, and who Today moves on to", async () => {
    // Arrange
    await openWrapUp();

    // Act
    const sheet = screen.getByTestId("wrap-up");

    // Assert
    expect(within(sheet).getByText("Finish meeting · Today, 11:30 AM to 12:14 PM")).toBeOnTheScreen();
    expect(within(sheet).getByText("Thirty seconds now saves digging later. This goes on Morgan's record, under Sessions.")).toBeOnTheScreen();
    expect(within(sheet).getByText("Round 2 prep")).toBeOnTheScreen();
    expect(within(sheet).getByRole("button", { name: "Remove Resume review" })).toBeOnTheScreen();
    expect(within(sheet).getByLabelText("Add a tag")).toBeOnTheScreen();
    expect(within(sheet).getByLabelText("Notes (only advisors see these)")).toBeOnTheScreen();
    expect(within(sheet).getByRole("button", { name: "Next session (optional), Not set" })).toBeOnTheScreen();
    expect(within(sheet).getByLabelText("Tags for it")).toBeOnTheScreen();
    /* the foot of the sheet, pinned under its body */
    expect(screen.getByText("Saving ends the huddle. Today moves on to Riley at 2:00 PM.")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Save and finish" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Back to the huddle" })).toBeOnTheScreen();
  });

  test("with nobody after this session, saving only ends the huddle", async () => {
    // Arrange
    await openWrapUp(day({ board: [ALEX, MORGAN_SESSION] }));

    // Act
    const line = screen.getByText(/^Saving ends the huddle/);

    // Assert
    expect(line).toHaveTextContent("Saving ends the huddle.", { exact: true });
  });

  test("Save and finish sends the wrap-up, ends the huddle and moves Today on to Riley", async () => {
    // Arrange
    const fetchMock = await openWrapUp();
    await fireEvent.press(screen.getByRole("button", { name: "Remove Resume review" }));
    await fireEvent.changeText(screen.getByLabelText("Add a tag"), "LBO drill");
    await fireEvent(screen.getByLabelText("Add a tag"), "submitEditing");
    await fireEvent.changeText(screen.getByLabelText("Notes (only advisors see these)"), "  Walked the LBO twice.  ");
    await fireEvent.press(screen.getByRole("button", { name: "Next session (optional), Not set" }));
    await fireEvent.press(screen.getByRole("button", { name: "Mon, Dec 14" }));
    await fireEvent.press(screen.getByRole("button", { name: "11 AM" }));
    await fireEvent.press(screen.getByRole("button", { name: "30" }));
    await fireEvent.press(screen.getByRole("button", { name: "Done" }));
    await fireEvent.changeText(screen.getByLabelText("Tags for it"), "Mock technical screen");

    // Act
    await fireEvent.press(screen.getByRole("button", { name: "Save and finish" }));

    // Assert
    expect(bodiesSent(fetchMock, "POST", "/advisor/appointments/2/finish")).toEqual([
      {
        tags: "Round 2 prep, LBO drill",
        notes: "Walked the LBO twice.",
        nextStartsAt: new Date(2026, 11, 14, 11, 30).toISOString(),
        nextTags: "Mock technical screen",
      },
    ]);
    await waitFor(() => expect(screen.queryByTestId("wrap-up")).not.toBeOnTheScreen());
    expect(screen).toHaveSearchParams({});
    await waitFor(() => expect(screen.queryByTestId("huddle")).not.toBeOnTheScreen());
    expect(await screen.findByText("Meet Riley at 2:00 PM")).toBeOnTheScreen();
    expect(await screen.findByText("3 of 3 today")).toBeOnTheScreen();
  });

  test("a meeting finished early still moves Today on: the day is read again", async () => {
    // Arrange
    const fetchMock = await openWrapUp(day(), new Date(2026, 11, 7, 11, 50));
    const boardReads = bodiesSent(fetchMock, "GET", "/advisor/appointments").length;

    // Act
    await fireEvent.press(screen.getByRole("button", { name: "Save and finish" }));

    // Assert
    expect(await screen.findByText("Meet Riley at 2:00 PM")).toBeOnTheScreen();
    expect(bodiesSent(fetchMock, "GET", "/advisor/appointments").length).toBeGreaterThan(boardReads);
  });

  test("a wrap-up the server refuses shows its message and keeps the sheet open", async () => {
    // Arrange
    await openWrapUp(day({ finish: () => json({ message: "That session is already finished." }, 409) }));

    // Act
    await fireEvent.press(screen.getByRole("button", { name: "Save and finish" }));

    // Assert
    expect(await screen.findByText("That session is already finished.")).toBeOnTheScreen();
    expect(screen.getByTestId("wrap-up")).toBeOnTheScreen();
  });

  test("a bad request names what is wrong", async () => {
    // Arrange
    await openWrapUp(day({ finish: () => json({ message: "Notes are too long." }, 400) }));

    // Act
    await fireEvent.press(screen.getByRole("button", { name: "Save and finish" }));

    // Assert
    expect(await screen.findByText("Notes are too long.")).toBeOnTheScreen();
  });

  test("any other failure asks to try again", async () => {
    // Arrange
    await openWrapUp(day({ finish: () => json({ message: "Something broke inside." }, 500) }));

    // Act
    await fireEvent.press(screen.getByRole("button", { name: "Save and finish" }));

    // Assert
    expect(await screen.findByText("Could not finish the meeting. Please try again.")).toBeOnTheScreen();
    expect(screen.queryByText("Something broke inside.")).not.toBeOnTheScreen();
  });

  test("Back to the huddle closes the sheet and the huddle goes on", async () => {
    // Arrange
    const fetchMock = await openWrapUp();

    // Act
    await fireEvent.press(screen.getByRole("button", { name: "Back to the huddle" }));
    await act(async () => {
      await jest.advanceTimersByTimeAsync(10);
    });

    // Assert
    expect(screen.queryByTestId("wrap-up")).not.toBeOnTheScreen();
    expect(screen).toHaveSearchParams({});
    expect(screen.getByTestId("huddle")).toBeOnTheScreen();
    expect(bodiesSent(fetchMock, "POST", "/advisor/appointments/2/finish")).toHaveLength(0);
  });
});
