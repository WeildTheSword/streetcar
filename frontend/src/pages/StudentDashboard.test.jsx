import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { StudentDashboard } from "./StudentDashboard";
import { fetchStudent } from "@/services/api";
import { FALLBACK_STUDENT } from "@/data/fallback";
import { addToSchedule, fetchGoal, fetchMyAppointments, fetchSummary, saveGoal } from "@/services/studentService";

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
    // Dawn remembers a walkthrough once it is closed; each test starts unseen.
    localStorage.clear();
    vi.restoreAllMocks();
  });

  test("each alumni conversation is drawn as an icon labelled with the alum's name", async () => {
    // Arrange
    await renderDashboard();

    // Act
    const icon = screen.getByRole("img", { name: FALLBACK_STUDENT.conversations[0].name });

    // Assert
    expect(icon.querySelector("img")).not.toBeNull();
    expect(icon).not.toHaveTextContent(FALLBACK_STUDENT.conversations[0].initials);
  });

  test("renders the student's name and every section of the path", async () => {
    // Arrange
    await renderDashboard();

    // Act — nothing to act on; this checks what rendered
    // Assert
    expect(fetchStudent).toHaveBeenCalledWith("morgan-thibodaux");
    // In the hero, and as the goal's target role.
    expect(screen.getAllByText(FALLBACK_STUDENT.targetRole).length).toBeGreaterThan(1);
    expect(screen.getByText("What's on your mind")).toBeInTheDocument();
    expect(screen.getByText("My top firms")).toBeInTheDocument();
    expect(screen.queryByText("Strategies for me")).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Recommended courses" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Alumni conversations" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "This week" })).toBeInTheDocument();
    expect(screen.getByText(`${FALLBACK_STUDENT.courses[0].code} · ${FALLBACK_STUDENT.courses[0].title}`)).toBeInTheDocument();
    const first = FALLBACK_STUDENT.courses[0];
    expect(
      screen.getByText(`${first.instructor} · ${first.meeting} · ${first.credits} credits`),
    ).toBeInTheDocument();
    expect(screen.getAllByRole("img", { name: /^Fit for your target role: \d of 5$/ })).toHaveLength(
      FALLBACK_STUDENT.courses.length,
    );
    expect(screen.getByText(FALLBACK_STUDENT.firms[0].name, { ignore: "option" })).toBeInTheDocument();
    // On the goal card, the path card's firm pile and in My top firms.
    expect(screen.getAllByRole("img", { name: `${FALLBACK_STUDENT.firms[0].name} logo` })).toHaveLength(3);
    expect(screen.getByText(FALLBACK_STUDENT.conversations[0].name)).toBeInTheDocument();
  });

  test("the next advising meeting leads the page, above the welcome", async () => {
    // Arrange
    const soon = new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString();
    fetchMyAppointments.mockResolvedValue([
      { id: 9, withId: 1, withName: "Bill Hudlow", withCharacter: null, startsAt: soon, tags: [] },
    ]);

    // Act
    await renderDashboard();
    const pill = await screen.findByRole("region", { name: "Your next advising meeting" });

    // Assert
    const welcome = screen.getByText("Welcome back, Morgan.");
    expect(pill.compareDocumentPosition(welcome) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(within(pill).getByRole("button", { name: "Message Bill" })).toBeInTheDocument();
  });

  test("the sidebar counts come from the student's summary", async () => {
    // Arrange
    fetchSummary.mockResolvedValue({ alumni: 2, appointments: 1, applications: 6 });

    // Act
    await renderDashboard();

    // Assert
    expect(await screen.findByRole("link", { name: /Applications\s*6/ })).toHaveAttribute("href", "/student/applications");
    // Alumni and Appointments are no longer places in the sidebar (SCRUM-209).
    const sidebar = within(screen.getByRole("complementary"));
    expect(sidebar.getAllByRole("link").map((a) => a.getAttribute("href"))).not.toContain("/student/alumni");
  });

  test("Dawn first comes in here, after onboarding, and introduces herself before the match score", async () => {
    // Arrange
    await renderDashboard();
    expect(screen.getByText("Hi, I'm Dawn.")).toBeInTheDocument();

    // Act
    fireEvent.click(screen.getByRole("button", { name: "Next" }));

    // Assert
    expect(screen.getByText("The match score, and its alternatives")).toBeInTheDocument();
    expect(screen.getByText("2 of 5")).toBeInTheDocument();
  });

  test("advancing the walkthrough moves it from the match score to the courses", async () => {
    // Arrange
    await renderDashboard();
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(screen.getByText("The match score, and its alternatives")).toBeInTheDocument();

    // Act
    fireEvent.click(screen.getByRole("button", { name: "Next" }));

    // Assert
    expect(screen.getByText("Courses ranked by fit, not popularity")).toBeInTheDocument();
    expect(screen.queryByText("The match score, and its alternatives")).not.toBeInTheDocument();
    expect(screen.getByText("3 of 5")).toBeInTheDocument();
  });

  test("every dashboard action is a link to the page it names", async () => {
    // Arrange
    await renderDashboard();
    const destinations = {
      "Log a move": "/student/applications",
      "Book with Bill": "/student/appointments",
      "View fingerprint": "/student/fingerprint",
      "See all": "/student/courses",
      "Inbox": "/student/alumni",
      "Refine your target list": "/student/applications",
    };

    // Act — nothing to act on; this checks where each action leads
    // Assert
    for (const [name, href] of Object.entries(destinations)) {
      expect(screen.getByRole("link", { name })).toHaveAttribute("href", href);
    }
    expect(screen.queryByText("Open full playbook →")).not.toBeInTheDocument();
    // The phone's alumni and concerns cards have no buttons of their own.
    expect(screen.queryByRole("link", { name: "Open Sarah's reply" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Articulate your concerns/ })).not.toBeInTheDocument();
  });

  const goalRow = (label, value) => screen.getByRole("button", { name: `${label}: ${value}. Change` });
  const choose = (label, value, choice) => {
    fireEvent.click(goalRow(label, value));
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: choice }));
  };

  test("the goal starts from the API's target role and likeliest firm, and a change is saved to /me/goal", async () => {
    // Arrange
    fetchGoal.mockResolvedValue(null);
    saveGoal.mockImplementation((goal) => Promise.resolve(goal));
    await renderDashboard();
    expect(goalRow("Target role", "Investment Banker")).toBeInTheDocument();
    expect(goalRow("Target company", "Goldman Sachs")).toBeInTheDocument();

    // Act
    choose("Target role", "Investment Banker", "Private Equity Analyst");

    // Assert
    expect(goalRow("Target role", "Private Equity Analyst")).toBeInTheDocument();
    await waitFor(() =>
      expect(saveGoal).toHaveBeenCalledWith({ targetRole: "Private Equity Analyst", targetCompany: "Goldman Sachs" }),
    );
  });

  test("the path card tags the chosen goal role as Your target and follows a change at once", async () => {
    // Arrange
    fetchGoal.mockResolvedValue(null);
    saveGoal.mockImplementation((goal) => Promise.resolve(goal));
    await renderDashboard();
    const top = screen.getByTestId("path-card-top");
    expect(within(top).getByRole("heading")).toHaveTextContent("Investment Banker");
    expect(within(top).getByTestId("your-target")).toBeInTheDocument();

    // Act
    choose("Target role", "Investment Banker", "M&A Consultant");

    // Assert
    expect(within(screen.getByTestId("path-card-top")).queryByTestId("your-target")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Next path" }));
    fireEvent.click(screen.getByRole("button", { name: "Next path" }));
    expect(within(screen.getByTestId("path-card-top")).getByRole("heading")).toHaveTextContent("M&A Consultant");
    expect(within(screen.getByTestId("path-card-top")).getByTestId("your-target")).toBeInTheDocument();
  });

  test("choosing a company from the logo list saves it", async () => {
    // Arrange
    fetchGoal.mockResolvedValue(null);
    saveGoal.mockImplementation((goal) => Promise.resolve(goal));
    await renderDashboard();

    // Act
    choose("Target company", "Goldman Sachs", "Morgan Stanley");

    // Assert
    await waitFor(() =>
      expect(saveGoal).toHaveBeenCalledWith({ targetRole: "Investment Banker", targetCompany: "Morgan Stanley" }),
    );
    expect(goalRow("Target company", "Morgan Stanley")).toBeInTheDocument();
  });

  test("a saved goal from the API replaces the default", async () => {
    // Arrange
    fetchGoal.mockResolvedValue({ targetRole: "M&A Consultant", targetCompany: "Morgan Stanley" });

    // Act
    await renderDashboard();

    // Assert
    expect(await screen.findByRole("button", { name: "Target role: M&A Consultant. Change" })).toBeInTheDocument();
    expect(goalRow("Target company", "Morgan Stanley")).toBeInTheDocument();
  });

  test("a role set by onboarding, with no company yet, shows beside the likeliest firm (SCRUM-173)", async () => {
    // Arrange
    fetchGoal.mockResolvedValue({ targetRole: "Software Engineer", targetCompany: null });

    // Act
    await renderDashboard();

    // Assert
    expect(await screen.findByRole("button", { name: "Target role: Software Engineer. Change" })).toBeInTheDocument();
    expect(goalRow("Target company", "Goldman Sachs")).toBeInTheDocument();
  });

  test("this week is the phone's stack, and Show all opens the full list", async () => {
    // Arrange
    await renderDashboard();
    const total = FALLBACK_STUDENT.weeklyActions.length;

    // Act
    fireEvent.click(screen.getByRole("button", { name: `Show all ${total}` }));

    // Assert
    expect(screen.getByTestId("week-stack-cards")).toHaveAttribute("data-open", "true");
    expect(screen.getByRole("button", { name: "Show less" })).toBeInTheDocument();
  });

  test("hearting a recommended course saves it and lists it under Your schedule", async () => {
    // Arrange
    addToSchedule.mockImplementation((entry) => Promise.resolve(entry));
    await renderDashboard();
    const first = FALLBACK_STUDENT.courses[0];

    // Act
    fireEvent.click(screen.getByRole("button", { name: `Save ${first.code} to your schedule` }));

    // Assert
    await waitFor(() => expect(addToSchedule).toHaveBeenCalledWith(expect.objectContaining({ code: first.code, title: first.title })));
    expect(screen.getByRole("heading", { name: "Your schedule" })).toBeInTheDocument();
    expect(screen.getByTestId("schedule-row")).toHaveTextContent(`${first.code} · ${first.title}`);
  });
});
