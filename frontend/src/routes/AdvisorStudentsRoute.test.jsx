import { fireEvent, render, screen, within } from "@testing-library/react";
import { Link, MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, test, vi } from "vitest";
import { AdvisorStudentsRoute } from "./AdvisorStudentsRoute";

vi.mock("@/pages/AdvisorStudentsPage", () => ({ AdvisorStudentsPage: () => "Roster page" }));
vi.mock("@/pages/AdvisorTrendsPage", () => ({ AdvisorTrendsPage: () => "Insights page" }));
vi.mock("@/pages/SubmissionsPage", () => ({
  default: ({ titled = true }) => (titled ? "Profiles page, titled" : "Profiles page"),
}));
vi.mock("@/components/AppShell", async (importOriginal) => ({
  ...(await importOriginal()),
  AppShell: ({ sections, user, children }) => (
    <div data-testid="app-shell" data-active={sections[0].items.find((item) => item.active)?.key}>
      <span>{user.name}</span>
      {children}
    </div>
  ),
}));
vi.mock("@/auth/useAuth", () => ({
  useAuth: () => ({
    session: { role: "ADVISOR", displayName: "Bill Hudlow", subtitle: "Advisor", initials: "BH" },
    logout: vi.fn(),
  }),
}));

const renderAt = (url) =>
  render(
    <MemoryRouter initialEntries={[url]}>
      <Link to="/advisor/students?tab=profiles">Open profiles</Link>
      <Routes>
        <Route path="/advisor/students" element={<AdvisorStudentsRoute />} />
      </Routes>
    </MemoryRouter>,
  );

describe("AdvisorStudentsRoute", () => {
  test.each([
    ["/advisor/students", "Roster page"],
    ["/advisor/students?tab=roster", "Roster page"],
    ["/advisor/students?tab=roster&student=42", "Roster page"],
    ["/advisor/students?tab=insights", "Insights page"],
    ["/advisor/students?tab=nonsense", "Roster page"],
  ])("at %s renders the %s", (url, page) => {
    // Arrange + Act
    renderAt(url);

    // Assert
    expect(screen.getByText(page)).toBeInTheDocument();
  });

  test("the profiles tab renders the submissions page inside the shell, on Students", () => {
    // Arrange + Act
    renderAt("/advisor/students?tab=profiles");

    // Assert
    const shell = screen.getByTestId("app-shell");
    expect(shell).toHaveTextContent("Profiles page");
    expect(shell).toHaveTextContent("Bill Hudlow");
    expect(shell).toHaveAttribute("data-active", "students");
  });

  test("the profiles tab is headed PROFILES under the Students tabs, Profiles current, advisor-only list untitled", () => {
    // Arrange + Act
    renderAt("/advisor/students?tab=profiles");

    // Assert
    expect(screen.getByRole("heading", { level: 1, name: "PROFILES." })).toBeInTheDocument();
    expect(screen.getByText("EVERY ACADEMIC PROFILE, NEWEST FIRST.")).toBeInTheDocument();
    const tabs = screen.getByRole("navigation", { name: "Students views" });
    expect(within(tabs).getByRole("link", { name: "Profiles" })).toHaveAttribute("aria-current", "page");
    expect(within(tabs).getByRole("link", { name: "Roster" })).not.toHaveAttribute("aria-current");
    expect(screen.queryByText("Profiles page, titled")).not.toBeInTheDocument();
  });

  test("switching the tab to profiles swaps the roster for the submissions page", () => {
    // Arrange
    renderAt("/advisor/students");
    expect(screen.getByText("Roster page")).toBeInTheDocument();

    // Act
    fireEvent.click(screen.getByRole("link", { name: "Open profiles" }));

    // Assert
    expect(screen.getByText("Profiles page")).toBeInTheDocument();
    expect(screen.queryByText("Roster page")).not.toBeInTheDocument();
  });
});
