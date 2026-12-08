import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { AdvisorStudentsPage } from "./AdvisorStudentsPage";
import { fetchStudentAccount, fetchStudentReports } from "@/services/advisorService";
import { startHuddle } from "@/services/huddleService";
import { fetchStudentResume } from "@/services/studentService";

vi.mock("@/services/advisorService");
vi.mock("@/services/studentService", () => ({ fetchStudentResume: vi.fn() }));
vi.mock("@/services/huddleService", () => ({
  fetchHuddle: vi.fn(() => Promise.resolve(null)),
  joinHuddle: vi.fn(() => Promise.resolve(null)),
  leaveHuddle: vi.fn(() => Promise.resolve(null)),
  startHuddle: vi.fn(),
  finishAppointment: vi.fn(),
}));
vi.mock("@/auth/useAuth", () => ({
  useAuth: () => ({
    session: { displayName: "Bill Hudlow", subtitle: "Freeman · Consultant", initials: "BH" },
    logout: vi.fn(),
  }),
}));

const ROWS = [
  { id: 4, name: "Chris Boudreaux", email: "chris@tulane.edu", classYear: "2027", submissions: 1,
    applications: 2, offers: 0, appointments: 1, conversations: 1, resume: true },
  { id: 2, name: "Morgan Thibodaux", email: "morgan@tulane.edu", classYear: "2026", submissions: 0,
    applications: 0, offers: 0, appointments: 0, conversations: 0, resume: false },
];

const CHRIS = {
  id: 4,
  name: "Chris Boudreaux",
  email: "chris@tulane.edu",
  classYear: "2027",
  submissions: [
    { id: 9, gpa: 3.5, completedCourses: "CMPS 1500", major: "Finance", careerGoal: "Analyst",
      createdAt: "2026-11-17T18:00:00Z" },
  ],
  conversations: [],
  appointments: [
    { id: 3, studentId: 4, studentName: "Chris Boudreaux", initials: "CB", startsAt: "2099-11-18T17:30:00Z",
      tags: ["First session"], notes: null, endedAt: null },
  ],
  applications: [],
  resume: null,
  hasResume: true,
  concerns: [],
};

function Where() {
  const location = useLocation();
  return <output aria-label="Location">{location.pathname + location.search}</output>;
}

const renderPage = (entry = "/advisor/students") =>
  render(
    <MemoryRouter initialEntries={[entry]}>
      <AdvisorStudentsPage />
      <Where />
    </MemoryRouter>,
  );

const sidebar = () => screen.getAllByRole("navigation").find((nav) => within(nav).queryByRole("link", { name: "Today" }));

describe("AdvisorStudentsPage: the roster", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    fetchStudentResume.mockResolvedValue(null);
  });

  test("is headed STUDENTS with the Roster, Profiles and Insights tabs, Roster current", async () => {
    // Arrange
    fetchStudentReports.mockResolvedValue(ROWS);

    // Act
    renderPage();

    // Assert
    expect(screen.getByRole("heading", { level: 1, name: "STUDENTS." })).toBeInTheDocument();
    expect(await screen.findByText("2 ON YOUR LIST.")).toBeInTheDocument();
    const tabs = screen.getByRole("navigation", { name: "Students views" });
    expect(within(tabs).getByRole("link", { name: "Roster" })).toHaveAttribute("aria-current", "page");
    expect(within(tabs).getByRole("link", { name: "Profiles" })).toHaveAttribute("href", "/advisor/students?tab=profiles");
    expect(within(tabs).getByRole("link", { name: "Insights" })).toHaveAttribute("href", "/advisor/students?tab=insights");
    expect(within(sidebar()).getByRole("link", { name: "Students" })).toHaveAttribute("aria-current", "page");
  });

  test("the Profiles tab moves to ?tab=profiles", async () => {
    // Arrange
    fetchStudentReports.mockResolvedValue(ROWS);
    renderPage();

    // Act
    fireEvent.click(within(screen.getByRole("navigation", { name: "Students views" })).getByRole("link", { name: "Profiles" }));

    // Assert
    expect(screen.getByRole("status", { name: "Location" })).toHaveTextContent("/advisor/students?tab=profiles");
  });

  test("lists every student in the roster table, with Download CSV and a Start huddle button per row", async () => {
    // Arrange
    fetchStudentReports.mockResolvedValue(ROWS);

    // Act
    renderPage();

    // Assert
    const chris = await screen.findByRole("row", { name: /Chris Boudreaux/ });
    expect(within(chris).getByRole("button", { name: "Start huddle" })).toBeInTheDocument();
    expect(screen.getByRole("row", { name: /Morgan Thibodaux/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Download CSV" })).toBeEnabled();
  });

  test("the search narrows the roster by name or email", async () => {
    // Arrange
    fetchStudentReports.mockResolvedValue(ROWS);
    renderPage();
    await screen.findByRole("row", { name: /Chris Boudreaux/ });

    // Act
    fireEvent.change(screen.getByRole("searchbox", { name: "Search name or email" }), { target: { value: "morgan@" } });

    // Assert
    expect(screen.queryByRole("row", { name: /Chris Boudreaux/ })).not.toBeInTheDocument();
    expect(screen.getByRole("row", { name: /Morgan Thibodaux/ })).toBeInTheDocument();
    expect(screen.getByText("Showing 1 of 2 accounts · choose a row to open the record")).toBeInTheDocument();
  });

  test("choosing a row opens that student's record", async () => {
    // Arrange
    fetchStudentReports.mockResolvedValue(ROWS);
    fetchStudentAccount.mockResolvedValue(CHRIS);
    renderPage();

    // Act
    fireEvent.click(within(await screen.findByRole("row", { name: /Chris Boudreaux/ })).getByText("chris@tulane.edu"));

    // Assert
    expect(await screen.findByRole("heading", { level: 1, name: "CHRIS BOUDREAUX." })).toBeInTheDocument();
    expect(fetchStudentAccount).toHaveBeenCalledWith(4);
    expect(screen.getByRole("status", { name: "Location" })).toHaveTextContent("/advisor/students?student=4");
  });

  test("a failed roster load can be retried", async () => {
    // Arrange
    fetchStudentReports
      .mockRejectedValueOnce(new Error("Unable to load the student report. Please try again."))
      .mockResolvedValue(ROWS);
    renderPage();
    expect(await screen.findByRole("alert")).toHaveTextContent("Unable to load the student report.");

    // Act
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));

    // Assert
    expect(await screen.findByRole("row", { name: /Chris Boudreaux/ })).toBeInTheDocument();
  });
});

describe("AdvisorStudentsPage: a student's record", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    fetchStudentResume.mockResolvedValue(null);
  });

  test("a ?student= link opens the record, headed by their name under Students and Roster", async () => {
    // Arrange
    fetchStudentAccount.mockResolvedValue(CHRIS);

    // Act
    renderPage("/advisor/students?student=4");

    // Assert
    expect(await screen.findByRole("heading", { level: 1, name: "CHRIS BOUDREAUX." })).toBeInTheDocument();
    expect(fetchStudentAccount).toHaveBeenCalledWith(4);
    expect(fetchStudentReports).not.toHaveBeenCalled();
    const crumbs = screen.getByRole("navigation", { name: "Breadcrumb" });
    expect(within(crumbs).getByRole("link", { name: "Roster" })).toHaveAttribute("href", "/advisor/students");
    expect(crumbs).toHaveTextContent("Chris Boudreaux");
    expect(within(screen.getByRole("navigation", { name: "Students views" })).getByRole("link", { name: "Roster" }))
      .toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("region", { name: "Chris Boudreaux" })).toBeInTheDocument();
  });

  test("the record header offers Message, Start huddle and Open resume", async () => {
    // Arrange
    fetchStudentAccount.mockResolvedValue(CHRIS);
    startHuddle.mockResolvedValue({ appointmentId: 1 });
    renderPage("/advisor/students?student=4");
    await screen.findByRole("heading", { level: 1, name: "CHRIS BOUDREAUX." });

    // Act
    fireEvent.click(screen.getByRole("button", { name: "Start huddle" }));

    // Assert
    await waitFor(() => expect(startHuddle).toHaveBeenCalledWith(4));
    expect(screen.getByRole("button", { name: "Message" })).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: "Open resume" })[0]).toHaveAttribute("href", "/resumes/4");
  });

  test("a failed record load says so", async () => {
    // Arrange
    fetchStudentAccount.mockRejectedValue(new Error("Unable to load that student. Please try again."));

    // Act
    renderPage("/advisor/students?student=4");

    // Assert
    expect(await screen.findByRole("alert")).toHaveTextContent("Unable to load that student. Please try again.");
  });
});
