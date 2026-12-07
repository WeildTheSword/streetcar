import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { StudentDashboard } from "./StudentDashboard";
import { fetchStudent } from "@/services/api";
import { FALLBACK_STUDENT } from "@/data/fallback";
import { fetchSummary } from "@/services/studentService";

vi.mock("@/services/api");
vi.mock("@/services/studentService");
vi.mock("@/auth/useAuth", () => ({
  useAuth: () => ({
    session: {
      profileId: "morgan-thibodaux",
      displayName: "Morgan A. Thibodaux",
      subtitle: "Finance + CS · Junior",
      initials: "MT",
    },
    logout: vi.fn(),
    restartDemo: vi.fn(),
  }),
}));

// The walkthrough scrolls its target into view; jsdom has no layout to scroll.
const originalScrollIntoView = Element.prototype.scrollIntoView;

const renderDashboard = async () => {
  fetchStudent.mockResolvedValue(FALLBACK_STUDENT);
  render(
    <MemoryRouter>
      <StudentDashboard />
    </MemoryRouter>,
  );
  await screen.findByText("Welcome back, Morgan.");
};

describe("StudentDashboard", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    Element.prototype.scrollIntoView = vi.fn();
  });
  afterEach(() => {
    Element.prototype.scrollIntoView = originalScrollIntoView;
    vi.restoreAllMocks();
  });

  test("renders the student's name and every section of the path", async () => {
    // Arrange
    await renderDashboard();

    // Act — nothing to act on; this checks what rendered
    // Assert
    expect(fetchStudent).toHaveBeenCalledWith("morgan-thibodaux");
    expect(screen.getByText(FALLBACK_STUDENT.targetRole)).toBeInTheDocument();
    expect(screen.getByText("Your next advising meeting")).toBeInTheDocument();
    expect(screen.getByText("What's on your mind")).toBeInTheDocument();
    expect(screen.getByText("My top firms")).toBeInTheDocument();
    expect(screen.getByText("Strategies for me")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Courses for Spring" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Alumni conversations" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "This week" })).toBeInTheDocument();
    expect(screen.getByText(FALLBACK_STUDENT.courses[0].title)).toBeInTheDocument();
    const first = FALLBACK_STUDENT.courses[0];
    expect(
      screen.getByText(`${first.meeting} · ${first.credits} credits`),
    ).toBeInTheDocument();
    expect(screen.getByText(FALLBACK_STUDENT.firms[0].name)).toBeInTheDocument();
    expect(
      screen.getByRole("img", { name: `${FALLBACK_STUDENT.firms[0].name} logo` }),
    ).toBeInTheDocument();
    expect(screen.getByText(FALLBACK_STUDENT.conversations[0].name)).toBeInTheDocument();
  });

  test("the sidebar counts come from the student's summary", async () => {
    // Arrange
    fetchSummary.mockResolvedValue({ alumni: 2, appointments: 1, applications: 6 });

    // Act
    await renderDashboard();

    // Assert
    expect(await screen.findByRole("link", { name: /Applications\s*6/ })).toHaveAttribute("href", "/student/applications");
    expect(screen.getByRole("link", { name: /Alumni\s*2/ })).toHaveAttribute("href", "/student/alumni");
    expect(screen.getByRole("link", { name: /Appointments\s*1/ })).toBeInTheDocument();
  });

  test("advancing the walkthrough moves it from the match score to the courses", async () => {
    // Arrange
    await renderDashboard();
    expect(screen.getByText("The match score, and its alternatives")).toBeInTheDocument();

    // Act
    fireEvent.click(screen.getByRole("button", { name: "Next" }));

    // Assert
    expect(screen.getByText("Courses ranked by fit, not popularity")).toBeInTheDocument();
    expect(screen.queryByText("The match score, and its alternatives")).not.toBeInTheDocument();
    expect(screen.getByText("2 of 4")).toBeInTheDocument();
  });

  test("every dashboard action is a link to the page it names", async () => {
    // Arrange
    await renderDashboard();
    const destinations = {
      "Log a move": "/student/applications",
      "Book with Bill": "/student/appointments",
      "View fingerprint →": "/student/fingerprint",
      "See all 8 →": "/student/courses",
      "Inbox →": "/student/alumni",
      "Open Sarah's reply": "/student/alumni",
      "Send Rachel's draft": "/student/alumni",
      "Articulate your concerns →": "/student/appointments",
      "Refine your target list →": "/student/applications",
    };

    // Act — nothing to act on; this checks where each action leads
    // Assert
    for (const [name, href] of Object.entries(destinations)) {
      expect(screen.getByRole("link", { name })).toHaveAttribute("href", href);
    }
    expect(screen.queryByText("Open full playbook →")).not.toBeInTheDocument();
  });
});
