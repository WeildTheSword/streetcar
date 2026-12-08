import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { describe, expect, test } from "vitest";
import { StudentsHeader } from "./StudentsHeader";

function Where() {
  const location = useLocation();
  return <output aria-label="Location">{location.pathname + location.search}</output>;
}

describe("StudentsHeader", () => {
  const renderHeader = (props) =>
    render(
      <MemoryRouter initialEntries={["/advisor/students?tab=insights"]}>
        <StudentsHeader {...props} />
        <Where />
      </MemoryRouter>,
    );

  test("shows the title, the line, the crumbs and the three tabs with the current one marked", () => {
    // Arrange + Act
    renderHeader({
      tab: "insights",
      title: "INSIGHTS.",
      lede: "HOW APPLICATIONS ARE CONVERTING.",
      crumbs: [{ label: "Students", to: "/advisor/students" }, { label: "Outcomes" }],
    });

    // Assert
    expect(screen.getByRole("heading", { level: 1, name: "INSIGHTS." })).toBeInTheDocument();
    expect(screen.getByText("HOW APPLICATIONS ARE CONVERTING.")).toBeInTheDocument();
    const crumbs = screen.getByRole("navigation", { name: "Breadcrumb" });
    expect(within(crumbs).getByRole("link", { name: "Students" })).toHaveAttribute("href", "/advisor/students");
    expect(within(crumbs).getByText("Outcomes")).toHaveAttribute("aria-current", "page");
    const tabs = within(screen.getByRole("navigation", { name: "Students views" })).getAllByRole("link");
    expect(tabs.map((link) => link.textContent)).toEqual(["Roster", "Profiles", "Insights"]);
    expect(tabs[2]).toHaveAttribute("aria-current", "page");
  });

  test("the Roster tab goes back to the roster", () => {
    // Arrange
    renderHeader({ tab: "insights", title: "INSIGHTS." });

    // Act
    fireEvent.click(screen.getByRole("link", { name: "Roster" }));

    // Assert
    expect(screen.getByRole("status", { name: "Location" })).toHaveTextContent(/^\/advisor\/students$/);
  });
});
