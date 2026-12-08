import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { AdvisorTrendsPage } from "./AdvisorTrendsPage";
import { fetchHiringTrends, fetchOutcomes } from "@/services/advisorService";

vi.mock("@/services/advisorService");
vi.mock("@/auth/useAuth", () => ({
  useAuth: () => ({
    session: { displayName: "Bill Hudlow", subtitle: "Freeman · Consultant", initials: "BH" },
    logout: vi.fn(),
  }),
}));

const TRENDS = {
  studentApplications: [
    { company: "Goldman Sachs", applications: 3, interviews: 2, offers: 0 },
    { company: "McKinsey", applications: 1, interviews: 0, offers: 1 },
  ],
  alumniEmployers: [{ employer: "Goldman Sachs", alumni: 2 }],
  alumniCities: [{ city: "New York, NY", alumni: 4 }, { city: "New Orleans, LA", alumni: 1 }],
  totalApplications: 4,
  totalAlumni: 5,
};

const OUTCOMES = {
  total: 4,
  funnel: { applied: 2, interview: 1, offer: 1, rejected: 0 },
  offerRate: 25,
  offers: [{ studentId: 4, studentName: "Chris Boudreaux", company: "McKinsey", roleTitle: "Business Analyst", appliedOn: "2026-10-30" }],
  byStudent: [{ studentId: 4, studentName: "Chris Boudreaux", applications: 4, interviews: 1, offers: 1 }],
};

function Where() {
  const location = useLocation();
  return <output aria-label="Location">{location.pathname + location.search}</output>;
}

const renderPage = (entry = "/advisor/students?tab=insights") =>
  render(
    <MemoryRouter initialEntries={[entry]}>
      <AdvisorTrendsPage />
      <Where />
    </MemoryRouter>,
  );

const sidebar = () => screen.getAllByRole("navigation").find((nav) => within(nav).queryByRole("link", { name: "Today" }));

describe("AdvisorTrendsPage", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  test("shows applications by company and alumni by employer and city", async () => {
    // Arrange
    fetchHiringTrends.mockResolvedValue(TRENDS);

    // Act
    renderPage();

    // Assert
    const byCompany = await screen.findByRole("list", { name: "Student applications by company" });
    expect(within(byCompany).getByText("Goldman Sachs")).toBeInTheDocument();
    expect(within(byCompany).getByText("2 interviews · 0 offers")).toBeInTheDocument();
    expect(within(screen.getByRole("list", { name: "Alumni by employer" })).getByText("Goldman Sachs")).toBeInTheDocument();
    expect(within(screen.getByRole("list", { name: "Alumni by city" })).getByText("New Orleans, LA")).toBeInTheDocument();
    expect(screen.getByText("4 applications")).toBeInTheDocument();
    expect(within(sidebar()).getByRole("link", { name: "Students" })).toHaveAttribute("aria-current", "page");
  });

  test("is headed INSIGHTS under the Students tabs, Insights current, on the Hiring view", async () => {
    // Arrange
    fetchHiringTrends.mockResolvedValue(TRENDS);

    // Act
    renderPage();

    // Assert
    expect(screen.getByRole("heading", { level: 1, name: "INSIGHTS." })).toBeInTheDocument();
    expect(screen.getByText("WHERE STUDENTS APPLY, WHERE ALUMNI LAND.")).toBeInTheDocument();
    const tabs = screen.getByRole("navigation", { name: "Students views" });
    expect(within(tabs).getByRole("link", { name: "Insights" })).toHaveAttribute("aria-current", "page");
    const views = screen.getByRole("navigation", { name: "Insights views" });
    expect(within(views).getByRole("link", { name: "Hiring" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("navigation", { name: "Breadcrumb" })).toHaveTextContent("StudentsInsightsHiring");
    expect(await screen.findByRole("group", { name: "Hiring totals" })).toBeInTheDocument();
  });

  test("the Outcomes view shows the funnel, the offers and the by-student table", async () => {
    // Arrange
    fetchHiringTrends.mockResolvedValue(TRENDS);
    fetchOutcomes.mockResolvedValue(OUTCOMES);
    renderPage();

    // Act
    fireEvent.click(within(screen.getByRole("navigation", { name: "Insights views" })).getByRole("link", { name: "Outcomes" }));

    // Assert
    expect(screen.getByRole("status", { name: "Location" })).toHaveTextContent("/advisor/students?tab=insights&view=outcomes");
    expect(screen.getByText("HOW APPLICATIONS ARE CONVERTING.")).toBeInTheDocument();
    expect(await screen.findByRole("group", { name: "Application funnel" })).toHaveTextContent("Offer rate25%");
    expect(screen.getByText("McKinsey · Business Analyst")).toBeInTheDocument();
    expect(screen.getByRole("row", { name: /Chris Boudreaux/ })).toBeInTheDocument();
  });

  test("with no data each panel says so", async () => {
    // Arrange
    fetchHiringTrends.mockResolvedValue({
      studentApplications: [], alumniEmployers: [], alumniCities: [], totalApplications: 0, totalAlumni: 0,
    });

    // Act
    renderPage();

    // Assert
    expect(await screen.findByText("No student has tracked an application yet.")).toBeInTheDocument();
    expect(screen.getByText("No alumni employers on file.")).toBeInTheDocument();
    expect(screen.getByText("No alumni cities on file.")).toBeInTheDocument();
  });

  test("a failed load can be retried", async () => {
    // Arrange
    fetchHiringTrends
      .mockRejectedValueOnce(new Error("Unable to load hiring trends. Please try again."))
      .mockResolvedValue(TRENDS);
    renderPage();
    expect(await screen.findByRole("alert")).toHaveTextContent("Unable to load hiring trends.");

    // Act
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));

    // Assert
    expect(await screen.findByText("McKinsey")).toBeInTheDocument();
    expect(fetchHiringTrends).toHaveBeenCalledTimes(2);
  });
});
