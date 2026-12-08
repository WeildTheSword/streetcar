import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { StudentDashboard } from "./StudentDashboard";
import { ChatContext, IDLE_CHAT } from "@/chat/chatContext";
import { fetchStudent } from "@/services/api";
import { FALLBACK_STUDENT } from "@/data/fallback";
import { hasSeenTour } from "@/lib/dawnTour";
import {
  fetchGoal,
  fetchMyAlumni,
  fetchMyAppointments,
  fetchOnboarding,
  fetchSummary,
  saveGoal,
} from "@/services/studentService";

vi.mock("@/services/api");
vi.mock("@/services/studentService");
vi.mock("@/services/chatService");
const SESSION = {
  profileId: "morgan-thibodaux",
  displayName: "Morgan A. Thibodaux",
  subtitle: "Finance + CS · Junior",
  initials: "MT",
};
vi.mock("@/auth/useAuth", () => ({
  useAuth: () => ({ session: SESSION, logout: vi.fn() }),
}));

// The walkthrough scrolls its target into view; jsdom has no layout to scroll.
const originalScrollIntoView = Element.prototype.scrollIntoView;

// 9:14 on Monday, December 7, local time.
const NOW = new Date(2026, 11, 7, 9, 14);
const at = (month, day, hour, minute = 0) => new Date(2026, month, day, hour, minute).toISOString();
const BILL = { withId: 1, withName: "Bill Hudlow", withCharacter: null };
const APPOINTMENTS = [
  { id: 1, ...BILL, startsAt: at(10, 12, 11, 30), tags: ["Resume review"] },
  { id: 2, ...BILL, startsAt: at(11, 7, 11, 30), tags: ["Goldman Round 2"] },
];

function WhereAmI() {
  const location = useLocation();
  return <p data-testid="where">{`${location.pathname}${location.search}${location.hash}`}</p>;
}

const renderDashboard = async ({ entry = "/student", conversations = null } = {}) => {
  fetchStudent.mockResolvedValue(FALLBACK_STUDENT);
  render(
    <ChatContext.Provider value={{ ...IDLE_CHAT, conversations }}>
      <MemoryRouter initialEntries={[entry]}>
        <StudentDashboard />
        <WhereAmI />
      </MemoryRouter>
    </ChatContext.Provider>,
  );
  await screen.findByRole("heading", { level: 1, name: "MORNING, MORGAN." });
};

const where = () => screen.getByTestId("where").textContent;
const follows = (a, b) => Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);

describe("StudentDashboard (My Path)", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(NOW);
    Element.prototype.scrollIntoView = vi.fn();
  });
  afterEach(() => {
    vi.useRealTimers();
    Element.prototype.scrollIntoView = originalScrollIntoView;
    // Dawn remembers a walkthrough once it is closed; each test starts unseen.
    localStorage.clear();
    vi.restoreAllMocks();
  });

  test("renders in scroll order: the pill, the hero, Plan and People, Advising sessions, the alumni teaser, the footer", async () => {
    // Arrange
    fetchMyAppointments.mockResolvedValue(APPOINTMENTS);
    fetchMyAlumni.mockResolvedValue([]);

    // Act
    await renderDashboard();
    const pill = await screen.findByRole("region", { name: "Your next advising meeting" });

    // Assert
    const order = [
      pill,
      screen.getByRole("heading", { level: 1, name: "MORNING, MORGAN." }),
      screen.getByRole("region", { name: "PLAN" }),
      screen.getByRole("region", { name: "PEOPLE" }),
      screen.getByRole("region", { name: "SESSIONS WITH BILL." }),
      screen.getByRole("region", { name: "Alumni Center" }),
      screen.getByText("Student Portal · v0.4"),
    ];
    order.slice(1).forEach((node, i) => expect(follows(order[i], node)).toBe(true));
    expect(screen.getByText("Tulane University Pilot · New Orleans, LA")).toBeInTheDocument();
    expect(screen.getByText("FERPA opt-in · You control what is shared")).toBeInTheDocument();
    // The pill and the sessions share one fetch.
    expect(fetchMyAppointments).toHaveBeenCalledTimes(1);
    expect(fetchStudent).toHaveBeenCalledWith("morgan-thibodaux");
  });

  test("the hero carries the real fit, the goal with Change, Plan Spring 2027, Find alumni and Why 87%", async () => {
    // Arrange, Act
    await renderDashboard();

    // Assert
    expect(screen.getByTestId("fit-line")).toHaveTextContent("YOU ARE AN 87% FIT FOR INVESTMENT BANKER.");
    expect(screen.getByTestId("goal-line")).toHaveTextContent("Investment Banker at Goldman Sachs");
    expect(screen.getByRole("link", { name: "Plan Spring 2027" })).toHaveAttribute(
      "href",
      "/student/courses?term=202710&tab=catalogue",
    );
    expect(screen.getByRole("link", { name: "Find alumni" })).toHaveAttribute("href", "/messages/alumni");
    expect(screen.getByRole("button", { name: "Why 87%" })).toBeInTheDocument();
    expect(screen.getByText("Roles by current fit")).toBeInTheDocument();
    expect(within(screen.getByTestId("path-card-top")).getByText("Next: Private Equity Analyst, 79%")).toBeInTheDocument();
  });

  test("Why 87% opens the account panel on Your record", async () => {
    // Arrange
    await renderDashboard();

    // Act
    fireEvent.click(screen.getByRole("button", { name: "Why 87%" }));

    // Assert
    expect(where()).toBe("/student?panel=record");
  });

  test("Change on the goal line opens the role list by fit; a choice is saved and the fit line follows it", async () => {
    // Arrange
    fetchGoal.mockResolvedValue(null);
    saveGoal.mockImplementation((goal) => Promise.resolve(goal));
    await renderDashboard();

    // Act
    fireEvent.click(within(screen.getByTestId("goal-line")).getByRole("button", { name: "Change" }));
    const sheet = screen.getByRole("dialog", { name: "Choose your target role" });
    fireEvent.click(within(sheet).getByRole("button", { name: "Private Equity Analyst, 79% fit" }));

    // Assert
    await waitFor(() =>
      expect(saveGoal).toHaveBeenCalledWith({ targetRole: "Private Equity Analyst", targetCompany: "Goldman Sachs" }),
    );
    expect(screen.getByTestId("fit-line")).toHaveTextContent("YOU ARE A 79% FIT FOR PRIVATE EQUITY ANALYST.");
    expect(screen.getByRole("button", { name: "Why 79%" })).toBeInTheDocument();
    expect(screen.getByTestId("goal-line")).toHaveTextContent("Private Equity Analyst at Goldman Sachs");
  });

  test("the dropped pieces are gone: tagline, Log a move, Book with Bill, the schedule, top firms, old alumni, courses", async () => {
    // Arrange, Act
    await renderDashboard();

    // Assert
    for (const gone of [
      /ten-year bet/,
      /Welcome back/,
      "Log a move",
      "Book with Bill",
      "View fingerprint",
      "Your schedule",
      "My top firms",
      "Refine your target list",
      "Alumni conversations",
      "Recommended courses",
    ]) {
      expect(screen.queryByText(gone)).not.toBeInTheDocument();
    }
    expect(screen.queryByRole("img", { name: /^Fit for your target role/ })).not.toBeInTheDocument();
  });

  test("People shows the latest replies from Messages, each opening its thread", async () => {
    // Arrange
    const conversations = [
      {
        id: 7,
        other: { userId: 70, name: "Anna Chen", role: "ALUMNI", subtitle: "VP, Investment Banking", character: null },
        lastMessage: { id: 1, body: "Happy to chat.", mine: false, sentAt: at(11, 7, 9, 0) },
        updatedAt: at(11, 7, 9, 0),
        unreadCount: 1,
      },
    ];
    await renderDashboard({ conversations });

    // Act
    fireEvent.click(within(screen.getByRole("list", { name: "Latest replies" })).getByRole("link", { name: /Anna Chen/ }));

    // Assert
    expect(where()).toBe("/messages/7");
  });

  test("Advising sessions lists the student's sessions with Bill, and #sessions scrolls to them", async () => {
    // Arrange
    fetchMyAppointments.mockResolvedValue(APPOINTMENTS);

    // Act
    await renderDashboard({ entry: "/student#sessions" });
    const sessions = await screen.findByRole("region", { name: "SESSIONS WITH BILL." });

    // Assert
    expect(within(sessions).getByText("1 booked · 1 past")).toBeInTheDocument();
    expect(within(sessions).getByText("Resume review")).toBeInTheDocument();
    expect(within(sessions).getByRole("button", { name: "Message Bill" })).toBeInTheDocument();
    await waitFor(() => expect(Element.prototype.scrollIntoView.mock.contexts).toContain(sessions));
  });

  test("Plan meta reads the date and the weeks to the student's expected graduation", async () => {
    // Arrange
    fetchOnboarding.mockResolvedValue({ expectedGraduation: "May 2027" });

    // Act
    await renderDashboard();

    // Assert
    await waitFor(() => expect(screen.getByTestId("plan-meta")).toHaveTextContent("December 7 · 23 weeks to graduation"));
  });

  test("the sidebar counts come from the student's summary", async () => {
    // Arrange
    fetchSummary.mockResolvedValue({ alumni: 2, appointments: 1, applications: 6 });

    // Act
    await renderDashboard();

    // Assert
    expect(await screen.findByRole("link", { name: /Applications\s*6/ })).toHaveAttribute("href", "/student/applications");
    const sidebar = within(screen.getByRole("complementary"));
    expect(sidebar.getAllByRole("link").map((a) => a.getAttribute("href"))).not.toContain("/student/alumni");
  });

  test("Dawn introduces herself, then step 1 is the match score, and its Next goes on to Courses for step 2", async () => {
    // Arrange
    await renderDashboard();
    expect(screen.getByText("Hi, I'm Dawn.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(screen.getByText("The match score, and its alternatives")).toBeInTheDocument();
    expect(screen.getByText("1 of 4")).toBeInTheDocument();

    // Act
    fireEvent.click(screen.getByRole("button", { name: "Next" }));

    // Assert
    expect(where()).toBe("/student/courses?tour=2");
    // Leaving for Courses marks her introduction seen, so My Path does not replay it after.
    expect(hasSeenTour(SESSION, "intro")).toBe(true);
  });

  test("My Path ignores ?tour=2, which is a Courses step, and drops it from the address", async () => {
    // Arrange, Act
    await renderDashboard({ entry: "/student?tour=2" });

    // Assert
    expect(screen.queryByText("Courses ranked by fit")).not.toBeInTheDocument();
    expect(screen.getByText("Hi, I'm Dawn.")).toBeInTheDocument();
    await waitFor(() => expect(where()).toBe("/student"));
  });

  test("My Path opened with ?tour=3 resumes the tour at step 3, then step 4 ends it", async () => {
    // Arrange, Act
    await renderDashboard({ entry: "/student?tour=3" });

    // Assert
    expect(screen.getByText("The advisor is already in the loop")).toBeInTheDocument();
    expect(screen.getByText("3 of 4")).toBeInTheDocument();
    expect(screen.queryByText("Hi, I'm Dawn.")).not.toBeInTheDocument();
    // The address forgets the step, so a reload does not reopen the tour.
    await waitFor(() => expect(where()).toBe("/student"));
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(screen.getByText("Now switch sides")).toBeInTheDocument();
    expect(screen.getByText("4 of 4")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Got it" })).toBeInTheDocument();
  });

  const goalRow = (label, value) => screen.getByRole("button", { name: `${label}: ${value}. Change` });
  const choose = (label, value, choice) => {
    fireEvent.click(goalRow(label, value));
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: choice }));
  };

  test("Plan > Your goal starts from the API's target role and likeliest firm, and a change is saved to /me/goal", async () => {
    // Arrange
    fetchGoal.mockResolvedValue(null);
    saveGoal.mockImplementation((goal) => Promise.resolve(goal));
    await renderDashboard();
    expect(goalRow("Target role", "Investment Banker")).toBeInTheDocument();
    expect(goalRow("Target company", "Goldman Sachs")).toBeInTheDocument();

    // Act
    choose("Target role", "Investment Banker", "Private Equity Analyst, 79% fit");

    // Assert
    expect(goalRow("Target role", "Private Equity Analyst")).toBeInTheDocument();
    await waitFor(() =>
      expect(saveGoal).toHaveBeenCalledWith({ targetRole: "Private Equity Analyst", targetCompany: "Goldman Sachs" }),
    );
  });

  test("the roles deck tags the chosen goal role as Your target and follows a change at once", async () => {
    // Arrange
    fetchGoal.mockResolvedValue(null);
    saveGoal.mockImplementation((goal) => Promise.resolve(goal));
    await renderDashboard();
    const top = screen.getByTestId("path-card-top");
    expect(within(top).getByRole("heading")).toHaveTextContent("Investment Banker");
    expect(within(top).getByTestId("your-target")).toBeInTheDocument();

    // Act
    choose("Target role", "Investment Banker", "M&A Consultant, 71% fit");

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
    expect(screen.getByTestId("fit-line")).toHaveTextContent("YOU ARE A 71% FIT FOR M&A CONSULTANT.");
  });

  test("a role set by onboarding, with no company yet, shows beside the likeliest firm (SCRUM-173)", async () => {
    // Arrange
    fetchGoal.mockResolvedValue({ targetRole: "Software Engineer", targetCompany: null });

    // Act
    await renderDashboard();

    // Assert
    expect(await screen.findByRole("button", { name: "Target role: Software Engineer. Change" })).toBeInTheDocument();
    expect(goalRow("Target company", "Goldman Sachs")).toBeInTheDocument();
    // A role the deck does not deal takes the target's fit.
    expect(screen.getByTestId("fit-line")).toHaveTextContent("YOU ARE AN 87% FIT FOR SOFTWARE ENGINEER.");
  });

  test("This week is the phone's stack, and Show all opens the full list", async () => {
    // Arrange
    await renderDashboard();
    const total = FALLBACK_STUDENT.weeklyActions.length;

    // Act
    fireEvent.click(screen.getByRole("button", { name: `Show all ${total}` }));

    // Assert
    expect(screen.getByTestId("week-stack-cards")).toHaveAttribute("data-open", "true");
    expect(screen.getByRole("button", { name: "Show less" })).toBeInTheDocument();
  });
});
