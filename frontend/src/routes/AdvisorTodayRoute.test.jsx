import { fireEvent, render, screen } from "@testing-library/react";
import { Link, MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, test, vi } from "vitest";
import { AdvisorTodayRoute } from "./AdvisorTodayRoute";

vi.mock("@/pages/AdvisorDashboard", () => ({ AdvisorDashboard: () => "Today page" }));
vi.mock("@/pages/AdvisorAppointmentsPage", () => ({ AdvisorAppointmentsPage: () => "Sessions page" }));
vi.mock("@/pages/AdvisorLogsPage", () => ({ AdvisorLogsPage: () => "Activity page" }));

const renderAt = (url) =>
  render(
    <MemoryRouter initialEntries={[url]}>
      <Link to="/advisor?view=activity">Open activity</Link>
      <Routes>
        <Route path="/advisor" element={<AdvisorTodayRoute />} />
      </Routes>
    </MemoryRouter>,
  );

describe("AdvisorTodayRoute", () => {
  test.each([
    ["/advisor", "Today page"],
    ["/advisor?view=sessions", "Sessions page"],
    ["/advisor?view=activity", "Activity page"],
    ["/advisor?view=nonsense", "Today page"],
    ["/advisor?panel=account", "Today page"],
  ])("at %s renders the %s", (url, page) => {
    // Arrange + Act
    renderAt(url);

    // Assert
    expect(screen.getByText(page)).toBeInTheDocument();
  });

  test("switching the view to activity swaps Today for the activity log", () => {
    // Arrange
    renderAt("/advisor?view=sessions");
    expect(screen.getByText("Sessions page")).toBeInTheDocument();

    // Act
    fireEvent.click(screen.getByRole("link", { name: "Open activity" }));

    // Assert
    expect(screen.getByText("Activity page")).toBeInTheDocument();
    expect(screen.queryByText("Sessions page")).not.toBeInTheDocument();
  });
});
