import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { NextUpCard, PrepSheet } from "./PrepSheet";
import { startHuddle } from "@/services/huddleService";

vi.mock("@/services/huddleService", () => ({
  fetchHuddle: vi.fn(() => Promise.resolve(null)),
  joinHuddle: vi.fn(),
  leaveHuddle: vi.fn(),
  startHuddle: vi.fn(),
  finishAppointment: vi.fn(),
}));

const at = (month, day, hour, minute = 0) => new Date(2026, month, day, hour, minute).toISOString();
const NOW = new Date(2026, 11, 7, 10, 48).getTime();

const NEXT = {
  id: 2,
  studentId: 12,
  studentName: "Michael Weild",
  startsAt: at(11, 7, 11, 30),
  tags: ["Goldman Round 2 prep", "Resume review"],
  notes: null,
  endedAt: null,
};

const ACCOUNT = {
  id: 12,
  name: "Michael Weild",
  email: "michael@tulane.edu",
  classYear: "Junior",
  submissions: [
    { id: 9, gpa: 3.9, completedCourses: "FINE 3010", major: "Finance + CS", careerGoal: "Investment Banker at Goldman Sachs", createdAt: at(9, 1, 9) },
  ],
  conversations: [
    { initials: "AC", name: "Anna Chen", role: "Freeman '22 · VP, IB, Goldman Sachs", snippet: "Thursday 3pm ET works for an LBO drill.", status: "reply", statusLabel: "Replied", unread: true, character: null },
    { initials: "DC", name: "David Chen", role: "Freeman '20 · JPMorgan M&A", snippet: "Sent an intro.", status: "sent", statusLabel: "Sent", unread: false, character: null },
  ],
  appointments: [
    { id: 1, studentId: 12, studentName: "Michael Weild", startsAt: at(10, 4, 11), tags: ["Resume review"], notes: "Tightened the summary.", endedAt: at(10, 4, 11, 40) },
    NEXT,
  ],
  applications: [
    { id: 21, company: "Evercore", roleTitle: "IB Summer Analyst", status: "applied", appliedOn: "2026-11-10", notes: null, updatedAt: at(10, 10, 9) },
    { id: 22, company: "Stifel", roleTitle: "IB Summer Analyst", status: "offer", appliedOn: "2026-10-01", notes: null, updatedAt: at(10, 20, 9) },
    { id: 23, company: "Lazard", roleTitle: "Analyst", status: "rejected", appliedOn: "2026-09-01", notes: null, updatedAt: at(9, 2, 9) },
  ],
  resume: { headline: "Finance + CS analyst, IB track", summary: "", experience: "", skills: "", updatedAt: at(11, 1, 9) },
  hasResume: true,
  concerns: [
    { title: "The technical screen", detail: "Froze on an LBO walk-through in my last mock.", tone: "rose" },
    { title: "NYC cost of living", detail: "Rent and signing-bonus math isn't adding up.", tone: "amber" },
  ],
};

const renderSheet = (props = {}) =>
  render(
    <MemoryRouter>
      <PrepSheet appointment={NEXT} account={ACCOUNT} now={NOW} {...props} />
    </MemoryRouter>,
  );

const card = (name) => screen.getByRole("region", { name });

describe("PrepSheet", () => {
  beforeEach(() => {
    vi.mocked(startHuddle).mockReset();
  });

  test("names the meeting up next and links the record", () => {
    // Arrange + Act
    renderSheet();

    // Assert
    expect(screen.getByText("Up next · Prep sheet")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "UP NEXT: MICHAEL WEILD, 11:30 AM" })).toBeInTheDocument();
    expect(screen.getByText("What to know before your 11:30 with Michael.")).toBeInTheDocument();
    expect(screen.getByText("Goldring-Woldenberg 340")).toBeInTheDocument();
    expect(screen.getByText("Starts in 42 min")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Open record" })).toHaveAttribute("href", "/advisor/students?student=12");
  });

  test("the time left reads in hours and minutes past the hour, and once the start passes says when it started", () => {
    // Arrange
    const view = renderSheet({ now: new Date(2026, 11, 7, 9, 46).getTime() });
    expect(screen.getByText("Starts in 1 h 44 min")).toBeInTheDocument();

    // Act
    view.rerender(
      <MemoryRouter>
        <PrepSheet appointment={NEXT} account={ACCOUNT} now={new Date(2026, 11, 7, 11, 35).getTime()} />
      </MemoryRouter>,
    );

    // Assert
    expect(screen.getByText("Started at 11:30 AM")).toBeInTheDocument();
  });

  test("1. on the agenda: this session's tags, and the last session with its notes", () => {
    // Arrange + Act
    renderSheet();

    // Assert
    const agenda = card("1. On the agenda");
    expect(within(agenda).getByText("Goldman Round 2 prep")).toBeInTheDocument();
    expect(within(agenda).getByText("Resume review", { selector: "li" })).toBeInTheDocument();
    expect(within(agenda).getByText("Last session Nov 4: Resume review")).toBeInTheDocument();
    expect(within(agenda).getByText("Tightened the summary.")).toBeInTheDocument();
    expect(within(agenda).getByRole("link", { name: "All sessions" })).toHaveAttribute("href", "/advisor?view=sessions");
  });

  test("2. since your last session: new applications, moves, replies and a new resume, from the records", () => {
    // Arrange + Act
    renderSheet();

    // Assert
    const since = card("2. Since your last session");
    expect(within(since).getByText("Since Nov 4")).toBeInTheDocument();
    expect(within(since).getByText("1 new application")).toBeInTheDocument();
    expect(within(since).getByText("Evercore.")).toBeInTheDocument();
    expect(within(since).getByText("Stifel made an offer")).toBeInTheDocument();
    expect(within(since).getByText("Anna Chen replied")).toBeInTheDocument();
    expect(within(since).getByText("Thursday 3pm ET works for an LBO drill.")).toBeInTheDocument();
    expect(within(since).getByText("Updated their resume")).toBeInTheDocument();
    expect(within(since).queryByText(/Lazard/)).not.toBeInTheDocument();
    expect(within(since).queryByText(/Spring 2027/)).not.toBeInTheDocument();
  });

  test("3. on their mind, 4. goal and fit, 5. talking to and 6. applications come from the student's own records", () => {
    // Arrange + Act
    renderSheet();

    // Assert
    const mind = card("3. On their mind");
    expect(within(mind).getByText("The technical screen")).toBeInTheDocument();
    expect(within(mind).getByText("NYC cost of living")).toBeInTheDocument();
    const goal = card("4. Goal and fit");
    expect(within(goal).getByText("Investment Banker at Goldman Sachs")).toBeInTheDocument();
    expect(within(goal).getByText("Finance + CS · GPA 3.9")).toBeInTheDocument();
    const talking = card("5. Talking to");
    expect(within(talking).getByText("2 alumni")).toBeInTheDocument();
    expect(within(talking).getByText("Anna Chen")).toBeInTheDocument();
    expect(within(talking).getByText("Replied")).toBeInTheDocument();
    const applications = card("6. Applications");
    expect(within(applications).getByText("3 tracked")).toBeInTheDocument();
    expect(within(applications).getByText("Offer")).toBeInTheDocument();
  });

  test("a student with nothing shared yet gets the empty lines, not sample text", () => {
    // Arrange
    const quiet = { ...ACCOUNT, conversations: [], applications: [], concerns: [], submissions: [], resume: null, appointments: [NEXT] };

    // Act
    renderSheet({ account: quiet });

    // Assert
    expect(within(card("1. On the agenda")).getByText("First session with Michael.")).toBeInTheDocument();
    expect(within(card("2. Since your last session")).getByText("Nothing new yet.")).toBeInTheDocument();
    expect(
      within(card("3. On their mind")).getByText(
        "Michael has not shared anything on their mind yet. This fills in when they say or type their concerns on My Path.",
      ),
    ).toBeInTheDocument();
    expect(within(card("4. Goal and fit")).getByText("No goal on file yet.")).toBeInTheDocument();
    expect(within(card("5. Talking to")).getByText("No alumni conversations yet.")).toBeInTheDocument();
  });

  test("while the meeting is under way it reads NOW and drops Start huddle", () => {
    // Arrange + Act
    renderSheet({ live: true });

    // Assert
    expect(screen.getByText("In session now · Prep sheet")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "NOW: MICHAEL WEILD, 11:30 AM" })).toBeInTheDocument();
    expect(screen.getByText("In session")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Start huddle" })).not.toBeInTheDocument();
  });

  test("Start huddle calls the API with this student and hands the huddle on", async () => {
    // Arrange
    vi.mocked(startHuddle).mockResolvedValue({ appointmentId: 90 });
    const onStarted = vi.fn();
    renderSheet({ onStarted });

    // Act
    fireEvent.click(screen.getByRole("button", { name: "Start huddle" }));

    // Assert
    await vi.waitFor(() => expect(onStarted).toHaveBeenCalledWith({ appointmentId: 90 }));
    expect(startHuddle).toHaveBeenCalledWith(12);
  });
});

describe("NextUpCard", () => {
  test("shows who is next with their goal, agenda and last session, and links the brief", () => {
    // Arrange + Act
    render(<NextUpCard appointment={NEXT} account={ACCOUNT} position={2} total={4} />);

    // Assert
    const next = screen.getByRole("region", { name: "Next up" });
    expect(within(next).getByText("2 of 4 today")).toBeInTheDocument();
    expect(within(next).getByText("Finance + CS · Junior · 11:30 AM")).toBeInTheDocument();
    expect(within(next).getByText("Michael Weild")).toBeInTheDocument();
    expect(within(next).getByText("Investment Banker at Goldman Sachs")).toBeInTheDocument();
    expect(within(next).getByText("Last session Nov 4: Resume review")).toBeInTheDocument();
    expect(within(next).getByRole("link", { name: "Read the brief" })).toHaveAttribute("href", "#prep-sheet");
  });
});
