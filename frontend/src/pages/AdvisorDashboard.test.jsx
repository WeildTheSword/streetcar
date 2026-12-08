import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { AdvisorDashboard } from "./AdvisorDashboard";
import { AuthContext } from "@/auth/authContext";
import { markTourSeen } from "@/lib/dawnTour";
import { fetchAdvisorDashboard } from "@/services/api";
import { fetchAppointments, fetchLogs, fetchStudentAccount } from "@/services/advisorService";
import { fetchHuddle, finishAppointment, startHuddle } from "@/services/huddleService";

vi.mock("@/services/api");
vi.mock("@/services/advisorService");
vi.mock("@/services/huddleService", () => ({
  fetchHuddle: vi.fn(() => Promise.resolve(null)),
  joinHuddle: vi.fn(() => Promise.resolve(null)),
  leaveHuddle: vi.fn(() => Promise.resolve(null)),
  startHuddle: vi.fn(),
  finishAppointment: vi.fn(),
}));
const SESSION = vi.hoisted(() => ({
  profileId: "bill-hudlow",
  displayName: "Bill Hudlow",
  subtitle: "Advisor · Freeman",
  initials: "BH",
  role: "ADVISOR",
  token: "advisor-token",
}));
vi.mock("@/auth/useAuth", () => ({ useAuth: () => ({ session: SESSION, logout: () => {} }) }));

// Today is drawn at 10:48 AM on Monday, December 7, 2026: Alex's 10:00 is done and Michael's 11:30 is next.
const at = (month, day, hour, minute = 0) => new Date(2026, month, day, hour, minute).toISOString();
const NOW = new Date(2026, 11, 7, 10, 48);

const entry = (id, studentId, studentName, startsAt, extra = {}) => ({
  id, studentId, studentName, initials: "", startsAt, tags: [], notes: null, endedAt: null, ...extra,
});
const ALEX = entry(1, 11, "Alex Park", at(11, 7, 10), { tags: ["Stripe product sense prep"], endedAt: at(11, 7, 10, 40) });
const MICHAEL = entry(2, 12, "Michael Weild", at(11, 7, 11, 30), { tags: ["Goldman Round 2 prep", "Resume review"] });
const JASMINE = entry(3, 13, "Jasmine L. Okoye", at(11, 7, 14), { tags: ["Two offers to weigh"] });
const ALUM_HUDDLE = entry(8, 40, "Sarah Goldberg", at(11, 7, 9));
const BOARD = [ALEX, MICHAEL, JASMINE, ALUM_HUDDLE];

// The dashboard payload still carries the demo's fixture student and updates; Today must not show them.
const DASHBOARD = {
  advisor: { id: "bill-hudlow", name: "Bill Hudlow", initials: "BH", title: "Advisor", studentCount: 4, appointmentCount: 3 },
  nextStudent: { name: "Morgan A. Thibodaux", targetRole: "Fixture Role", concerns: [], conversations: [], firms: [], strategies: [] },
  nextAppointment: null,
  schedule: [{ id: "1" }, { id: "2" }, { id: "3" }],
  updates: [{ title: "Fixture placement report" }],
  alumniRadar: [
    { initials: "AC", name: "Anna Chen '22", school: "Freeman · Finance", newRole: "VP, Investment Banking · Goldman Sachs", city: "New York, NY", matches: 2, matchLabel: "2 students", character: null },
  ],
};

const account = (id, name, extra = {}) => ({
  id, name, email: `${id}@tulane.edu`, classYear: "Junior",
  submissions: [], conversations: [], appointments: [], applications: [], resume: null, hasResume: false, concerns: [],
  ...extra,
});
const ACCOUNTS = {
  12: account(12, "Michael Weild", {
    submissions: [{ id: 9, gpa: 3.9, major: "Finance + CS", careerGoal: "Investment Banker at Goldman Sachs", createdAt: at(9, 1, 9) }],
    concerns: [{ title: "The technical screen", detail: "Froze on an LBO walk-through in my last mock.", tone: "rose" }],
    appointments: [entry(0, 12, "Michael Weild", at(10, 4, 11), { tags: ["Resume review"], endedAt: at(10, 4, 11, 40) }), MICHAEL],
  }),
  13: account(13, "Jasmine L. Okoye", { appointments: [JASMINE] }),
};

const LOGS = Array.from({ length: 6 }, (_, i) => ({
  type: "signup", actor: `Student ${i + 1}`, detail: `Created a student account ${i + 1}.`, at: new Date(NOW.getTime() - (i + 1) * 60_000).toISOString(),
}));

const huddleFor = (appointment, { withJoined = true, youJoined = false } = {}) => ({
  appointmentId: appointment.id,
  startsAt: appointment.startsAt,
  endsAt: appointment.startsAt,
  you: { id: 1, name: "Bill Hudlow", initials: "BH", role: "ADVISOR", character: null, joined: youJoined },
  with: { id: appointment.studentId, name: appointment.studentName, initials: "", role: "STUDENT", character: null, joined: withJoined },
});

const originalScrollIntoView = Element.prototype.scrollIntoView;

const renderToday = () =>
  render(
    <AuthContext.Provider value={{ session: SESSION }}>
      <MemoryRouter initialEntries={["/advisor"]}>
        <AdvisorDashboard />
      </MemoryRouter>
    </AuthContext.Provider>,
  );

const renderLoaded = async () => {
  const view = renderToday();
  await screen.findByRole("heading", { level: 1, name: "MORNING, BILL." });
  return view;
};

describe("AdvisorDashboard (Today)", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    Element.prototype.scrollIntoView = vi.fn();
    vi.spyOn(Date, "now").mockReturnValue(NOW.getTime());
    fetchAdvisorDashboard.mockResolvedValue(DASHBOARD);
    fetchAppointments.mockResolvedValue(BOARD);
    fetchLogs.mockResolvedValue(LOGS);
    fetchStudentAccount.mockImplementation((id) => Promise.resolve(ACCOUNTS[id]));
    fetchHuddle.mockResolvedValue(null);
    // Dawn's walkthrough is checked on its own; the others start with it already seen.
    markTourSeen(SESSION, "intro");
    markTourSeen(SESSION, "next-up");
  });
  afterEach(() => {
    Element.prototype.scrollIntoView = originalScrollIntoView;
    localStorage.clear();
    vi.restoreAllMocks();
  });

  test("the hero greets Bill by the time of day and says who is next", async () => {
    // Arrange + Act
    await renderLoaded();

    // Assert
    expect(fetchAdvisorDashboard).toHaveBeenCalledWith("bill-hudlow");
    expect(screen.getByText("TWO SESSIONS LEFT. MICHAEL IS NEXT.")).toBeInTheDocument();
    expect(screen.getByText("4 students")).toBeInTheDocument();
    const hero = screen.getByRole("region", { name: "Today" });
    expect(within(hero).getByRole("link", { name: "Open record" })).toHaveAttribute("href", "/advisor/students?student=12");
    expect(within(hero).getByRole("button", { name: "Message Michael" })).toBeInTheDocument();
  });

  test("in the afternoon the hero says AFTERNOON", async () => {
    // Arrange
    vi.spyOn(Date, "now").mockReturnValue(new Date(2026, 11, 7, 13, 0).getTime());

    // Act
    renderToday();

    // Assert
    expect(await screen.findByRole("heading", { level: 1, name: "AFTERNOON, BILL." })).toBeInTheDocument();
  });

  test("the pill names the next meeting with its countdown, Message and All sessions", async () => {
    // Arrange + Act
    await renderLoaded();

    // Assert
    const pill = screen.getByRole("region", { name: "Your next meeting" });
    expect(within(pill).getByText("Meet Michael at 11:30 AM")).toBeInTheDocument();
    expect(within(pill).getByText("today in Goldring-Woldenberg 340")).toBeInTheDocument();
    expect(within(pill).getByRole("timer", { name: "Starts in 00:42:00" })).toBeInTheDocument();
    expect(within(pill).getByRole("button", { name: "Message Michael" })).toBeInTheDocument();
    expect(within(pill).getByRole("link", { name: "All sessions" })).toHaveAttribute("href", "/advisor?view=sessions");
  });

  test("the strip lists today's student sessions in time order, the done one ticked and the next one ringed", async () => {
    // Arrange + Act
    await renderLoaded();

    // Assert
    const rows = within(screen.getByRole("list", { name: "Today's sessions" })).getAllByRole("listitem");
    expect(rows.map((row) => row.getAttribute("data-state"))).toEqual(["done", "next", "later"]);
    expect(rows.map((row) => within(row).getByText(/Park|Weild|Okoye/).textContent)).toEqual([
      "Alex Park",
      "Michael Weild",
      "Jasmine L. Okoye",
    ]);
    expect(screen.queryByText("Sarah Goldberg")).not.toBeInTheDocument();
  });

  test("the prep sheet is built from the next student's own record, and no fixture text shows", async () => {
    // Arrange + Act
    await renderLoaded();

    // Assert
    expect(fetchStudentAccount).toHaveBeenCalledWith(12);
    expect(screen.getByRole("heading", { level: 2, name: "UP NEXT: MICHAEL WEILD, 11:30 AM" })).toBeInTheDocument();
    const mind = await screen.findByRole("region", { name: "3. On their mind" });
    expect(within(mind).getByText("The technical screen")).toBeInTheDocument();
    const goal = screen.getByRole("region", { name: "4. Goal and fit" });
    expect(within(goal).getByText("Investment Banker at Goldman Sachs")).toBeInTheDocument();
    expect(within(screen.getByRole("region", { name: "1. On the agenda" })).getByText("Last session Nov 4: Resume review")).toBeInTheDocument();
    const next = screen.getByRole("region", { name: "Next up" });
    expect(within(next).getByText("2 of 3 today")).toBeInTheDocument();
    for (const fixture of [/Morgan/, /Fixture/, /Strategies for/, /top firm pick/]) {
      expect(screen.queryByText(fixture)).not.toBeInTheDocument();
    }
    expect(screen.queryByRole("heading", { name: "Updates" })).not.toBeInTheDocument();
  });

  test("Today shows the latest 5 activity events and links the rest", async () => {
    // Arrange + Act
    await renderLoaded();

    // Assert
    const activity = await screen.findByRole("region", { name: "Activity" });
    expect(within(activity).getAllByRole("listitem")).toHaveLength(5);
    expect(within(activity).queryByText("Student 6")).not.toBeInTheDocument();
    expect(within(activity).getByRole("link", { name: "See all" })).toHaveAttribute("href", "/advisor?view=activity");
  });

  test("the alumni radar sits at the bottom with View all and Draft intro", async () => {
    // Arrange + Act
    await renderLoaded();

    // Assert
    const radar = screen.getByRole("region", { name: "Alumni radar" });
    expect(within(radar).getByText("Anna Chen '22")).toBeInTheDocument();
    expect(within(radar).getByRole("link", { name: "View all" })).toHaveAttribute("href", "/messages/alumni");
    expect(within(radar).getByRole("link", { name: "Draft intro" })).toHaveAttribute("href", "/messages/alumni");
  });

  test("Start huddle on the prep sheet starts one with that student and shows the huddle", async () => {
    // Arrange
    startHuddle.mockResolvedValue(huddleFor(MICHAEL, { withJoined: false, youJoined: true }));
    await renderLoaded();
    const sheet = screen.getByRole("region", { name: "Prep sheet" });

    // Act
    fireEvent.click(within(sheet).getByRole("button", { name: "Start huddle" }));

    // Assert
    expect(await screen.findByRole("region", { name: "Huddle" })).toBeInTheDocument();
    expect(startHuddle).toHaveBeenCalledWith(12);
    expect(screen.getByText("Waiting for Michael")).toBeInTheDocument();
  });

  test("a refused Start huddle shows the 409 message inline", async () => {
    // Arrange
    startHuddle.mockRejectedValue(
      Object.assign(new Error("Conflict"), { status: 409, body: { message: "Finish the session under way first." } }),
    );
    await renderLoaded();
    const jasmine = within(screen.getByRole("list", { name: "Today's sessions" })).getAllByRole("listitem")[2];

    // Act
    fireEvent.click(within(jasmine).getByRole("button", { name: "Start huddle" }));

    // Assert
    expect(await within(jasmine).findByRole("alert")).toHaveTextContent("Finish the session under way first.");
    expect(startHuddle).toHaveBeenCalledWith(13);
  });

  test("while the meeting is under way the pill becomes the huddle with Finish meeting", async () => {
    // Arrange
    fetchHuddle.mockResolvedValue(huddleFor(MICHAEL));

    // Act
    await renderLoaded();

    // Assert
    const huddle = await screen.findByRole("region", { name: "Huddle" });
    expect(within(huddle).getByText("Michael is here")).toBeInTheDocument();
    for (const name of ["Join huddle", "Finish meeting"]) {
      expect(within(huddle).getByRole("button", { name })).toBeInTheDocument();
    }
    expect(screen.queryByRole("region", { name: "Your next meeting" })).not.toBeInTheDocument();
    expect(screen.getByText("MICHAEL IS WITH YOU RIGHT NOW.")).toBeInTheDocument();
    expect(screen.getAllByRole("listitem").find((row) => row.dataset.state === "live")).toHaveTextContent("In session");
    expect(screen.getByRole("heading", { level: 2, name: "NOW: MICHAEL WEILD, 11:30 AM" })).toBeInTheDocument();
  });

  test("a huddle whose meeting has already ended never takes the focus back", async () => {
    // Arrange
    // The board already has Michael's 11:30 finished, but the huddle read still reports it (as a stale poll would).
    const finishedMichael = { ...MICHAEL, endedAt: at(11, 7, 10, 45) };
    fetchAppointments.mockResolvedValue([ALEX, finishedMichael, JASMINE, ALUM_HUDDLE]);
    fetchHuddle.mockResolvedValue(huddleFor(MICHAEL));

    // Act
    await renderLoaded();
    await waitFor(() => expect(fetchHuddle).toHaveBeenCalled());
    await screen.findByRole("region", { name: "Huddle" });

    // Assert
    expect(screen.getByRole("heading", { level: 2, name: "UP NEXT: JASMINE L. OKOYE, 2:00 PM" })).toBeInTheDocument();
    expect(screen.getByText("ONE SESSION LEFT. JASMINE IS NEXT.")).toBeInTheDocument();
    expect(screen.queryByText("MICHAEL IS WITH YOU RIGHT NOW.")).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { level: 2, name: /^NOW: MICHAEL/ })).not.toBeInTheDocument();
    const rows = within(screen.getByRole("list", { name: "Today's sessions" })).getAllByRole("listitem");
    expect(rows.map((row) => row.getAttribute("data-state"))).toEqual(["done", "done", "next"]);
  });

  test("Finish meeting opens the wrap-up; saving finishes the session and Today moves on to Jasmine", async () => {
    // Arrange
    fetchHuddle.mockResolvedValue(huddleFor(MICHAEL));
    finishAppointment.mockResolvedValue({
      finished: { ...MICHAEL, notes: "Walked the LBO model twice.", endedAt: at(11, 7, 12, 14) },
      next: entry(30, 12, "Michael Weild", at(11, 14, 11, 30), { tags: ["Mock technical screen"] }),
    });
    await renderLoaded();
    fireEvent.click(await screen.findByRole("button", { name: "Finish meeting" }));
    const dialog = screen.getByRole("dialog", { name: "Wrap up with Michael." });
    expect(within(dialog).getByText("Saving ends the huddle. Today moves on to Jasmine at 2:00 PM.")).toBeInTheDocument();

    // Act
    fireEvent.change(within(dialog).getByLabelText("Notes (only advisors see these)"), {
      target: { value: "Walked the LBO model twice." },
    });
    fetchHuddle.mockResolvedValue(null);
    fireEvent.click(within(dialog).getByRole("button", { name: "Save and finish" }));

    // Assert
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(finishAppointment).toHaveBeenCalledWith(2, {
      tags: "Goldman Round 2 prep, Resume review",
      notes: "Walked the LBO model twice.",
      nextStartsAt: null,
      nextTags: null,
    });
    expect(await screen.findByRole("heading", { level: 2, name: "UP NEXT: JASMINE L. OKOYE, 2:00 PM" })).toBeInTheDocument();
    expect(screen.getByText("Meet Jasmine at 2:00 PM")).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Huddle" })).not.toBeInTheDocument();
    const rows = within(screen.getByRole("list", { name: "Today's sessions" })).getAllByRole("listitem");
    expect(rows.map((row) => row.getAttribute("data-state"))).toEqual(["done", "done", "next"]);
    expect(fetchStudentAccount).toHaveBeenCalledWith(13);
  });

  test("a failed load says so instead of drawing Today", async () => {
    // Arrange
    fetchAppointments.mockRejectedValue(new Error("offline"));

    // Act
    renderToday();

    // Assert
    expect(await screen.findByText("Could not load Today.")).toBeInTheDocument();
    expect(screen.queryByRole("heading", { level: 1, name: "MORNING, BILL." })).not.toBeInTheDocument();
  });
});

describe("Dawn's walkthrough on Today", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    Element.prototype.scrollIntoView = vi.fn();
    vi.spyOn(Date, "now").mockReturnValue(NOW.getTime());
    fetchAdvisorDashboard.mockResolvedValue(DASHBOARD);
    fetchAppointments.mockResolvedValue(BOARD);
    fetchLogs.mockResolvedValue(LOGS);
    fetchStudentAccount.mockImplementation((id) => Promise.resolve(ACCOUNTS[id]));
    fetchHuddle.mockResolvedValue(null);
    markTourSeen(SESSION, "intro");
  });
  afterEach(() => {
    Element.prototype.scrollIntoView = originalScrollIntoView;
    localStorage.clear();
    vi.restoreAllMocks();
  });

  test("starts on the Next up card with frame 07's copy, every target is on the page, and Next moves to the concerns", async () => {
    // Arrange
    const { container } = await renderLoaded();
    await screen.findByRole("region", { name: "3. On their mind" });
    expect(screen.getByText("Whoever is next, already briefed")).toBeInTheDocument();
    expect(
      screen.getByText(
        "Bill opens Today and the card for the 11:30 AM is ready: Michael's goal, fit and agenda. When the meeting ends, it moves on to the next student by itself.",
      ),
    ).toBeInTheDocument();
    expect(screen.getByText("1 of 3")).toBeInTheDocument();
    for (const target of ["next-up", "concerns", "radar"]) {
      expect(container.querySelector(`[data-tour="${target}"]`)).toBeInTheDocument();
    }

    // Act
    fireEvent.click(screen.getByRole("button", { name: "Next" }));

    // Assert
    expect(screen.getByText("What the student is actually worried about")).toBeInTheDocument();
    expect(screen.getByText("2 of 3")).toBeInTheDocument();
  });

  test("step 1 names whoever is really next: Jasmine at 2:00 PM once Michael's session is done", async () => {
    // Arrange
    fetchAppointments.mockResolvedValue([ALEX, { ...MICHAEL, endedAt: at(11, 7, 10, 45) }, JASMINE]);

    // Act
    await renderLoaded();

    // Assert
    expect(
      await screen.findByText(
        "Bill opens Today and the card for the 2:00 PM is ready: Jasmine's goal, fit and agenda. When the meeting ends, it moves on to the next student by itself.",
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Michael's goal/)).not.toBeInTheDocument();
  });

  test("with no meeting still to come, step 1 says so without naming a student or a time", async () => {
    // Arrange
    fetchAppointments.mockResolvedValue([ALEX]);

    // Act
    await renderLoaded();

    // Assert
    expect(screen.getByText("Whoever is next, already briefed")).toBeInTheDocument();
    expect(
      screen.getByText(
        "Bill opens Today and the card for the next meeting is ready: the student's goal, fit and agenda. When the meeting ends, it moves on to the next student by itself.",
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Michael|11:30/)).not.toBeInTheDocument();
  });
});
