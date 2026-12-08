import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { InsightsView } from "./InsightsView";
import { fetchHiringTrends, fetchOutcomes } from "@/services/advisorService";

vi.mock("@/services/advisorService");

const TRENDS = {
  studentApplications: [
    { company: "Goldman Sachs", applications: 3, interviews: 2, offers: 0 },
    { company: "McKinsey", applications: 1, interviews: 0, offers: 1 },
  ],
  alumniEmployers: [{ employer: "JPMorgan", alumni: 2 }],
  alumniCities: [{ city: "New York, NY", alumni: 4 }],
  totalApplications: 4,
  totalAlumni: 7,
};

const OUTCOMES = {
  total: 18,
  funnel: { applied: 11, interview: 3, offer: 3, rejected: 1 },
  offerRate: 17,
  offers: [
    { studentId: 6, studentName: "Jamie Okoye", company: "Deloitte", roleTitle: "Health Consulting Analyst",
      appliedOn: "2026-11-07" },
  ],
  byStudent: [
    { studentId: 4, studentName: "Chris Boudreaux", applications: 14, interviews: 2, offers: 1 },
  ],
};

function Where() {
  const location = useLocation();
  return <output aria-label="Location">{location.pathname + location.search}</output>;
}

const renderView = (view) =>
  render(
    <MemoryRouter initialEntries={["/advisor/students?tab=insights"]}>
      <InsightsView view={view} />
      <Where />
    </MemoryRouter>,
  );

describe("InsightsView", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    fetchHiringTrends.mockResolvedValue(TRENDS);
    fetchOutcomes.mockResolvedValue(OUTCOMES);
  });

  test("Hiring has tiles for applications, companies and alumni, and the three bar panels", async () => {
    // Arrange + Act
    renderView("hiring");

    // Assert
    const tiles = await screen.findByRole("group", { name: "Hiring totals" });
    expect(tiles).toHaveTextContent("Student applications4");
    expect(tiles).toHaveTextContent("Companies2");
    expect(tiles).toHaveTextContent("Alumni on Streetcar7");
    const byCompany = screen.getByRole("list", { name: "Student applications by company" });
    expect(within(byCompany).getByText("2 interviews · 0 offers")).toBeInTheDocument();
    expect(within(screen.getByRole("list", { name: "Alumni by employer" })).getByText("JPMorgan")).toBeInTheDocument();
    expect(within(screen.getByRole("list", { name: "Alumni by city" })).getByText("New York, NY")).toBeInTheDocument();
    expect(fetchOutcomes).not.toHaveBeenCalled();
  });

  test("Outcomes has the funnel tiles and the offer rate", async () => {
    // Arrange + Act
    renderView("outcomes");

    // Assert
    const funnel = await screen.findByRole("group", { name: "Application funnel" });
    expect(funnel).toHaveTextContent("Total18");
    expect(funnel).toHaveTextContent("Applied11");
    expect(funnel).toHaveTextContent("Interview3");
    expect(funnel).toHaveTextContent("Offer3");
    expect(funnel).toHaveTextContent("Rejected1");
    expect(funnel).toHaveTextContent("Offer rate17%");
    expect(fetchHiringTrends).not.toHaveBeenCalled();
  });

  test("Outcomes lists the offers and the by-student table", async () => {
    // Arrange + Act
    renderView("outcomes");

    // Assert
    const offer = (await screen.findByText("Deloitte · Health Consulting Analyst")).closest("li");
    expect(within(offer).getByRole("link", { name: "Jamie Okoye" })).toHaveAttribute("href", "/advisor/students?student=6");
    const row = screen.getByRole("row", { name: /Chris Boudreaux/ });
    expect(within(row).getAllByRole("cell").map((cell) => cell.textContent)).toEqual(["Chris Boudreaux", "14", "2", "1"]);
    expect(screen.getByText("1 student · each name opens the record")).toBeInTheDocument();
  });

  test("a student's name in the by-student table opens their record", async () => {
    // Arrange
    renderView("outcomes");

    // Act
    fireEvent.click(await screen.findByRole("link", { name: "Chris Boudreaux" }));

    // Assert
    expect(screen.getByRole("status", { name: "Location" })).toHaveTextContent("/advisor/students?student=4");
  });

  test("a failed outcomes load can be retried", async () => {
    // Arrange
    fetchOutcomes.mockReset();
    fetchOutcomes.mockRejectedValueOnce(new Error("Unable to load outcomes. Please try again.")).mockResolvedValue(OUTCOMES);
    renderView("outcomes");
    expect(await screen.findByRole("alert")).toHaveTextContent("Unable to load outcomes.");

    // Act
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));

    // Assert
    expect(await screen.findByText("Deloitte · Health Consulting Analyst")).toBeInTheDocument();
  });
});
