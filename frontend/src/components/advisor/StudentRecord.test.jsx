import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { RecordActions, StudentRecord } from "./StudentRecord";
import { startHuddle } from "@/services/huddleService";
import { fetchStudentResume } from "@/services/studentService";

vi.mock("@/services/huddleService", () => ({
  fetchHuddle: vi.fn(() => Promise.resolve(null)),
  joinHuddle: vi.fn(() => Promise.resolve(null)),
  leaveHuddle: vi.fn(() => Promise.resolve(null)),
  startHuddle: vi.fn(),
  finishAppointment: vi.fn(),
}));
vi.mock("@/services/studentService", () => ({ fetchStudentResume: vi.fn() }));

const NOW = new Date("2026-12-07T15:00:00Z");

const STUDENT = {
  id: 4,
  name: "Chris Boudreaux",
  email: "chris@tulane.edu",
  classYear: "2027",
  submissions: [
    { id: 9, gpa: 3.88, completedCourses: "ACCN 2010, ECON 1010", major: "Finance", careerGoal: "Investment Banker",
      createdAt: "2026-11-12T15:14:00Z" },
    { id: 5, gpa: 3.5, completedCourses: "ECON 1010", major: "Finance", careerGoal: "Private Equity Analyst",
      createdAt: "2026-04-30T21:02:00Z" },
  ],
  conversations: [
    { initials: "SK", name: "Sarah Kim", role: "Freeman '16 · Goldman IBD", snippet: "Happy to chat Thursday.",
      prefix: null, status: "reply", statusLabel: "Replied", meta: "NYC", time: "12 min", unread: true },
  ],
  appointments: [
    { id: 3, studentId: 4, studentName: "Chris Boudreaux", initials: "CB", startsAt: "2026-11-04T20:00:00Z",
      tags: ["Resume review"], notes: "Moved the headline to the IB track.", endedAt: "2026-11-04T20:40:00Z" },
    { id: 8, studentId: 4, studentName: "Chris Boudreaux", initials: "CB", startsAt: "2026-12-09T17:30:00Z",
      tags: ["Goldman Round 2 prep"], notes: null, endedAt: null },
  ],
  applications: [
    { id: 21, company: "Evercore", roleTitle: "M&A Summer Analyst", status: "interview", appliedOn: "2026-10-20",
      notes: "Superday next week", updatedAt: "2026-11-01T15:00:00Z" },
    { id: 22, company: "Stifel", roleTitle: "IB Summer Analyst", status: "offer", appliedOn: "2026-11-02",
      notes: null, updatedAt: "2026-11-03T15:00:00Z" },
  ],
  resume: null,
  hasResume: true,
  concerns: [{ title: "The technical screen", detail: "Froze on an LBO walk-through.", tone: "rose" }],
};

const RESUME = {
  header: { name: "Chris Boudreaux", contactLine: "New Orleans, LA" },
  sections: [
    { title: "Experience", entries: [{ mark: "HW", heading: "Hancock Whitney", role: "Summer Analyst", bullets: [] }] },
  ],
};

const renderRecord = (student = STUDENT) =>
  render(
    <MemoryRouter>
      <StudentRecord student={student} now={NOW} />
    </MemoryRouter>,
  );

describe("StudentRecord", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    fetchStudentResume.mockResolvedValue(RESUME);
  });

  test("the header card has their name, email, class year, goal from their latest profile and next session", async () => {
    // Arrange + Act
    renderRecord();

    // Assert
    const header = screen.getByRole("region", { name: "Chris Boudreaux" });
    expect(within(header).getByText("chris@tulane.edu · Class of 2027")).toBeInTheDocument();
    expect(within(header).getByText("Finance")).toBeInTheDocument();
    expect(within(header).getByText("Investment Banker")).toBeInTheDocument();
    const next = within(header).getByRole("group", { name: "Next session" });
    expect(next).toHaveTextContent("Wed, Dec 9");
    await screen.findByText("Hancock Whitney");
  });

  test("their ticket card is built from their own records", async () => {
    // Arrange + Act
    renderRecord();

    // Assert
    const ticket = screen.getByRole("group", { name: "Ticket" });
    expect(ticket).toHaveTextContent("Student");
    expect(ticket).toHaveTextContent("Chris Boudreaux");
    expect(ticket).toHaveTextContent("Finance · Class of 2027");
    expect(within(ticket).getByText("3.88")).toBeInTheDocument();
    expect(within(ticket).getByText("2 tracked, 1 offer")).toBeInTheDocument();
    await screen.findByText("Hancock Whitney");
  });

  test("on their mind, submitted profiles with Manage in Profiles, and applications with status", async () => {
    // Arrange + Act
    renderRecord();

    // Assert
    expect(screen.getByText("The technical screen.")).toBeInTheDocument();
    expect(screen.getByText("1 shared")).toBeInTheDocument();
    expect(screen.getByText("Finance: Investment Banker")).toBeInTheDocument();
    expect(screen.getByText("2 on file")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Manage in Profiles" })).toHaveAttribute("href", "/advisor/students?tab=profiles");
    const evercore = screen.getByText("Evercore · M&A Summer Analyst").closest("li");
    expect(within(evercore).getByText("Interview")).toBeInTheDocument();
    expect(within(screen.getByText("Stifel · IB Summer Analyst").closest("li")).getByText("Offer")).toBeInTheDocument();
    await screen.findByText("Hancock Whitney");
  });

  test("talking to lists their alumni conversations from Messages", async () => {
    // Arrange + Act
    renderRecord();

    // Assert
    expect(screen.getByText("1 alum · from Messages")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Sarah Kim" })).toBeInTheDocument();
    expect(screen.getByText("Replied")).toBeInTheDocument();
    await screen.findByText("Hancock Whitney");
  });

  test("the Sessions card has Book a session, the upcoming one and past ones with their notes", async () => {
    // Arrange + Act
    renderRecord();

    // Assert
    const sessions = screen.getByRole("heading", { name: "Sessions" }).closest("section");
    expect(within(sessions).getByRole("link", { name: "Book a session" })).toHaveAttribute("href", "/advisor?view=sessions");
    const upcoming = within(sessions).getByText("Goldman Round 2 prep").closest("li");
    expect(within(upcoming).getByText("Upcoming")).toBeInTheDocument();
    const past = within(sessions).getByText("Resume review").closest("li");
    expect(within(past).getByText("Completed")).toBeInTheDocument();
    expect(within(past).getByText("Moved the headline to the IB track.")).toBeInTheDocument();
    await screen.findByText("Hancock Whitney");
  });

  test("the resume read from their PDF is on the record, with Open resume", async () => {
    // Arrange + Act
    renderRecord();

    // Assert
    expect(await screen.findByText("Hancock Whitney")).toBeInTheDocument();
    expect(fetchStudentResume).toHaveBeenCalledWith(4);
    const resume = screen.getByRole("heading", { name: "Resume" }).closest("section");
    expect(within(resume).getByText("Read from their PDF")).toBeInTheDocument();
    expect(within(resume).getByRole("link", { name: "Open resume" })).toHaveAttribute("href", "/resumes/4");
  });

  test("a student with no PDF resume, no sessions and no profiles says so", () => {
    // Arrange + Act
    renderRecord({ ...STUDENT, hasResume: false, appointments: [], submissions: [], concerns: [] });

    // Assert
    expect(screen.getByText("No resume read from a PDF yet.")).toBeInTheDocument();
    expect(screen.getByText("No sessions yet.")).toBeInTheDocument();
    expect(screen.getByText("No profiles submitted yet.")).toBeInTheDocument();
    expect(screen.getByText("Nothing shared yet.")).toBeInTheDocument();
    expect(within(screen.getByRole("group", { name: "Next session" })).getByText("None booked")).toBeInTheDocument();
    expect(fetchStudentResume).not.toHaveBeenCalled();
  });
});

describe("RecordActions", () => {
  beforeEach(() => vi.clearAllMocks());

  const renderActions = (student = STUDENT) =>
    render(
      <MemoryRouter>
        <RecordActions student={student} />
      </MemoryRouter>,
    );

  test("offers Message, Start huddle and Open resume", () => {
    // Arrange + Act
    renderActions();

    // Assert
    expect(screen.getByRole("button", { name: "Message" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Start huddle" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Open resume" })).toHaveAttribute("href", "/resumes/4");
  });

  test("Start huddle starts one with this student", async () => {
    // Arrange
    startHuddle.mockResolvedValue({ appointmentId: 1 });
    renderActions();

    // Act
    fireEvent.click(screen.getByRole("button", { name: "Start huddle" }));

    // Assert
    await waitFor(() => expect(startHuddle).toHaveBeenCalledWith(4));
  });

  test("without a PDF resume there is no Open resume", () => {
    // Arrange + Act
    renderActions({ ...STUDENT, hasResume: false });

    // Assert
    expect(screen.queryByRole("link", { name: "Open resume" })).not.toBeInTheDocument();
  });
});
