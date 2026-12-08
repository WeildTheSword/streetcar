import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, test } from "vitest";
import { AlumniRadar } from "./AlumniRadar";

const RADAR = [
  { initials: "AC", name: "Anna Chen '22", school: "Freeman · Finance", newRole: "VP, Investment Banking · Goldman Sachs", city: "New York, NY", matches: 2, matchLabel: "2 students", character: null },
  { initials: "JW", name: "James Whitfield '22", school: "Freeman · Accounting", newRole: "Senior Manager · KPMG M&A", city: "Chicago, IL", matches: 0, matchLabel: "0 matches", character: null },
];

const renderRadar = (rows = RADAR) =>
  render(
    <MemoryRouter>
      <AlumniRadar alumniRadar={rows} />
    </MemoryRouter>,
  );

describe("AlumniRadar", () => {
  test("lays out the radar table: alum, new role, city and matches", () => {
    // Arrange + Act
    renderRadar();

    // Assert
    const radar = screen.getByRole("region", { name: "Alumni radar" });
    expect(within(radar).getByText("Recent role changes matching open student tracks")).toBeInTheDocument();
    for (const heading of ["Alum", "New role", "City", "Matches"]) {
      expect(within(radar).getByRole("columnheader", { name: heading })).toBeInTheDocument();
    }
    expect(within(radar).getByText("Anna Chen '22")).toBeInTheDocument();
    expect(within(radar).getByText("VP, Investment Banking · Goldman Sachs")).toBeInTheDocument();
    expect(within(radar).getByText("New York, NY")).toBeInTheDocument();
    expect(within(radar).getByText("2 students")).toBeInTheDocument();
  });

  test("View all and each matched row's Draft intro go to Messages, Alumni", () => {
    // Arrange + Act
    renderRadar();

    // Assert
    expect(screen.getByRole("link", { name: "View all" })).toHaveAttribute("href", "/messages/alumni");
    const intros = screen.getAllByRole("link", { name: "Draft intro" });
    expect(intros).toHaveLength(1);
    expect(intros[0]).toHaveAttribute("href", "/messages/alumni");
  });

  test("says so when no alum has a new role", () => {
    // Arrange + Act
    renderRadar([]);

    // Assert
    expect(screen.getByText("No recent role changes yet.")).toBeInTheDocument();
  });
});
