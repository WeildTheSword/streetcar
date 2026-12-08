import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { ResumeViewPage } from "./ResumeViewPage";
import { fetchStudentResume } from "@/services/studentService";

vi.mock("@/services/studentService");

const ADVISOR = { role: "ADVISOR", displayName: "Bill Hudlow", subtitle: "Freeman", initials: "BH" };
const STUDENT = { role: "STUDENT", displayName: "Chris Boudreaux", subtitle: "Finance · Junior", initials: "CB" };
const ALUM = { role: "ALUMNI", displayName: "Dana Alum", subtitle: "Alum", initials: "DA" };
let mockSession = ADVISOR;
vi.mock("@/auth/useAuth", () => ({
  useAuth: () => ({ session: mockSession, logout: vi.fn() }),
}));

const RESUME = {
  header: { name: "Chris Boudreaux", contactLine: "chris@tulane.edu · New Orleans, LA" },
  sections: [
    {
      title: "Experience",
      entries: [
        {
          mark: "HW", heading: "Hancock Whitney", role: "Summer Analyst", place: "New Orleans, LA",
          dates: "Jun 2026 – Aug 2026", bullets: [{ lead: "Built", rest: " a comparables model." }],
        },
      ],
    },
  ],
};

const renderPage = (path = "/resumes/4") =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/resumes/:studentId" element={<ResumeViewPage />} />
      </Routes>
    </MemoryRouter>,
  );

describe("ResumeViewPage", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mockSession = ADVISOR;
  });

  test("shows the Resume heading, the header card and the sections read-only, with Message for an advisor", async () => {
    // Arrange
    fetchStudentResume.mockResolvedValue(RESUME);

    // Act
    renderPage();

    // Assert
    expect(await screen.findByRole("heading", { level: 2, name: "Chris Boudreaux" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1, name: "RESUME." })).toBeInTheDocument();
    expect(screen.getByText("READ FROM THE PDF CHRIS UPLOADED.")).toBeInTheDocument();
    expect(screen.getByText("chris@tulane.edu · New Orleans, LA")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 3, name: "Experience" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 4, name: "Hancock Whitney" })).toBeInTheDocument();
    expect(fetchStudentResume).toHaveBeenCalledWith("4");
    expect(screen.getByRole("button", { name: "Message" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Back to thread" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Replace/ })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Students/ })).toHaveAttribute("aria-current", "page");
  });

  test("opened from a thread, it links back to that thread", async () => {
    // Arrange
    mockSession = ALUM;
    fetchStudentResume.mockResolvedValue(RESUME);

    // Act
    renderPage("/resumes/4?from=12");

    // Assert
    expect(await screen.findByRole("link", { name: "Back to thread" })).toHaveAttribute("href", "/messages/12");
    expect(screen.getByRole("button", { name: "Message" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Messages/ })).toHaveAttribute("aria-current", "page");
  });

  test("the student sees no Message button, a way back to Resume, and Resume lit in the sidebar", async () => {
    // Arrange
    mockSession = STUDENT;
    fetchStudentResume.mockResolvedValue(RESUME);

    // Act
    renderPage();

    // Assert
    expect(await screen.findByRole("heading", { level: 2, name: "Chris Boudreaux" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Message" })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to Resume" })).toHaveAttribute("href", "/student/resume");
    expect(screen.getByRole("link", { name: /^Resume$/ })).toHaveAttribute("aria-current", "page");
  });

  test("while loading it says so", () => {
    // Arrange
    fetchStudentResume.mockReturnValue(new Promise(() => {}));

    // Act
    renderPage();

    // Assert
    expect(screen.getByRole("heading", { name: "Loading" })).toBeInTheDocument();
    expect(screen.getByText("Loading the resume…")).toBeInTheDocument();
    expect(screen.getByText("READ FROM THE PDF THE STUDENT UPLOADED.")).toBeInTheDocument();
  });

  test("says so when the student has no resume on file", async () => {
    // Arrange
    fetchStudentResume.mockResolvedValue(null);

    // Act
    renderPage();

    // Assert
    expect(await screen.findByText("No resume on file for this student.")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "No resume on file" })).toBeInTheDocument();
  });

  test("a refused resume shows the reason with Try again", async () => {
    // Arrange
    fetchStudentResume.mockRejectedValue(
      Object.assign(new Error("You do not have permission to view that resume."), { status: 403 }),
    );

    // Act
    renderPage();

    // Assert
    expect(await screen.findByRole("alert")).toHaveTextContent("You do not have permission to view that resume.");
    expect(screen.getByRole("heading", { name: "Refused" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
  });

  test("a failed load shows the reason, and Try again loads it", async () => {
    // Arrange
    fetchStudentResume
      .mockRejectedValueOnce(Object.assign(new Error("Unable to load that resume. Please try again."), { status: 500 }))
      .mockResolvedValueOnce(RESUME);
    renderPage();
    expect(await screen.findByRole("alert")).toHaveTextContent("Unable to load that resume. Please try again.");
    const labelled = screen.queryByRole("heading", { name: "Could not load" }) !== null;

    // Act
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));

    // Assert
    expect(labelled).toBe(true);
    expect(await screen.findByRole("heading", { level: 2, name: "Chris Boudreaux" })).toBeInTheDocument();
    expect(fetchStudentResume).toHaveBeenCalledTimes(2);
  });
});
