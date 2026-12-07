import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { AdvisorDashboard } from "./AdvisorDashboard";
import { fetchAdvisorDashboard } from "@/services/api";
import { FALLBACK_ADVISOR_DASHBOARD } from "@/data/fallback";
import { useAuth } from "@/auth/useAuth";
import { markTourSeen } from "@/lib/dawnTour";

vi.mock("@/services/api");
vi.mock("@/auth/useAuth", () => ({
  useAuth: () => ({
    session: {
      profileId: "bill-hudlow",
      displayName: "Bill Hudlow",
      subtitle: "Freeman · Consultant",
      initials: "BH",
    },
    logout: vi.fn(),
  }),
}));

// The walkthrough scrolls its target into view; jsdom has no layout to scroll.
const originalScrollIntoView = Element.prototype.scrollIntoView;

const renderDashboard = async () => {
  fetchAdvisorDashboard.mockResolvedValue(FALLBACK_ADVISOR_DASHBOARD);
  const view = render(
    <MemoryRouter>
      <AdvisorDashboard />
    </MemoryRouter>,
  );
  await screen.findByRole("heading", { name: "Your next upcoming appointment" });
  return view;
};

describe("AdvisorDashboard", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    Element.prototype.scrollIntoView = vi.fn();
    // Today's schedule hides sessions that are over, so the console is drawn at 9:00 AM, before them all.
    vi.spyOn(Date, "now").mockReturnValue(new Date(2026, 11, 7, 9, 0).getTime());
    // Skip Dawn's one-time introduction so the walkthrough opens on the advisor steps.
    markTourSeen(useAuth().session, "intro");
  });
  afterEach(() => {
    Element.prototype.scrollIntoView = originalScrollIntoView;
    localStorage.clear();
    vi.restoreAllMocks();
  });

  test("each radar row and each of the next student's alumni is an icon labelled with their name", async () => {
    // Arrange
    const { nextStudent, alumniRadar } = FALLBACK_ADVISOR_DASHBOARD;
    await renderDashboard();

    // Act
    const radarIcon = screen.getByRole("img", { name: alumniRadar[0].name });
    const talkingIcon = screen.getByRole("img", { name: nextStudent.conversations[0].name });

    // Assert
    expect(radarIcon.querySelector("img")).not.toBeNull();
    expect(talkingIcon.querySelector("img")).not.toBeNull();
  });

  test("renders the advisor's greeting and every section of the console", async () => {
    // Arrange
    const { nextStudent, schedule, updates, alumniRadar } = FALLBACK_ADVISOR_DASHBOARD;
    const { container } = await renderDashboard();

    // Act — nothing to act on; this checks what rendered
    // Assert
    expect(fetchAdvisorDashboard).toHaveBeenCalledWith("bill-hudlow");
    expect(screen.getByText("Hi, Bill.")).toBeInTheDocument();
    expect(screen.getByText(nextStudent.targetRole)).toBeInTheDocument();
    expect(screen.getByText("Morgan is talking to")).toBeInTheDocument();
    expect(screen.getByText("Morgan is concerned about")).toBeInTheDocument();
    expect(screen.getByText("Morgan's top firm pick")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: `${nextStudent.firms[0].name} logo` })).toBeInTheDocument();
    expect(screen.getByText("Strategies for Morgan")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Today's Schedule" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Updates" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Alumni Radar" })).toBeInTheDocument();
    expect(screen.getByText(schedule[1].studentName)).toBeInTheDocument();
    expect(screen.getByText(updates[0].title)).toBeInTheDocument();
    expect(screen.getByText(alumniRadar[0].name)).toBeInTheDocument();
    for (const target of ["prebrief", "concerns", "radar"]) {
      expect(container.querySelector(`[data-tour="${target}"]`)).toBeInTheDocument();
    }
  });

  test("advancing the walkthrough moves it from the pre-brief to the concerns", async () => {
    // Arrange
    await renderDashboard();
    expect(screen.getByText("The same record, the other side")).toBeInTheDocument();

    // Act
    fireEvent.click(screen.getByRole("button", { name: "Next" }));

    // Assert
    expect(screen.getByText("What the student is actually worried about")).toBeInTheDocument();
    expect(screen.queryByText("The same record, the other side")).not.toBeInTheDocument();
    expect(screen.getByText("2 of 3")).toBeInTheDocument();
  });

  test("a failed load says so instead of rendering the console", async () => {
    // Arrange
    fetchAdvisorDashboard.mockRejectedValue(new Error("offline"));

    // Act
    render(
    <MemoryRouter>
      <AdvisorDashboard />
    </MemoryRouter>,
  );

    // Assert
    expect(await screen.findByText("Could not load your console.")).toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: "Your next upcoming appointment" }),
    ).not.toBeInTheDocument();
  });

  test("every console action is a link, and the controls with nowhere to go are gone", async () => {
    // Arrange
    const { nextAppointment, alumniRadar } = FALLBACK_ADVISOR_DASHBOARD;
    await renderDashboard();
    const matched = alumniRadar.filter((row) => row.matches > 0).length;

    // Act — nothing to act on; this checks where each action leads
    // Assert
    expect(screen.getByRole("link", { name: "View full schedule →" })).toHaveAttribute(
      "href",
      "/advisor/appointments",
    );
    expect(screen.getByRole("link", { name: "See Student View" })).toHaveAttribute(
      "href",
      `/advisor/students?student=${nextAppointment.studentId}`,
    );
    const intros = screen.getAllByRole("link", { name: "Draft intro →" });
    expect(intros).toHaveLength(matched);
    for (const intro of intros) expect(intro).toHaveAttribute("href", "/advisor/alumni");
    for (const gone of ["Customize My Dashboard", "Open full playbook →", "Archive →", "24h", "90d"]) {
      expect(screen.queryByText(gone)).not.toBeInTheDocument();
    }
  });
});
